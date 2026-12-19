import { ObjectId, type WithId } from "mongodb";

import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";
import { attachCustomerInfo, type Booking } from "../bookings/bookings.service.js";
import type { Transaction } from "../payments/payments.service.js";

// Better Auth user document theke amra shudhu safe field gulo'i ni.
export type AdminUser = {
  _id?: ObjectId;
  id?: string;
  name?: string;
  email?: string;
  image?: string | null;
  role?: string;
  createdAt?: Date;
  emailVerified?: boolean;
  disabled?: boolean;
};

export type UserRole = "customer" | "manager" | "admin";

const users = () => getDb().collection<AdminUser>("user");

// API response-e pathanor jonno safe shape (kono auth info nei)।
function toSafeUser(user: WithId<AdminUser>) {
  return {
    id: String(user._id),
    name: user.name ?? "",
    email: user.email ?? "",
    image: user.image ?? null,
    role: (user.role ?? "customer").toLowerCase(),
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt ?? null,
  };
}

// ---------- Overview ----------

export async function getAdminOverview() {
  const db = getDb();

  const roleCounts = await db
    .collection<AdminUser>("user")
    .aggregate<{ _id: string; count: number }>([
      { $group: { _id: { $ifNull: ["$role", "customer"] }, count: { $sum: 1 } } },
    ])
    .toArray();

  const byRole: Record<string, number> = {};
  for (const row of roleCounts) byRole[String(row._id).toLowerCase()] = row.count;

  const totalPackages = await db.collection("packages").countDocuments();

  const bookingCounts = await db
    .collection<Booking>("bookings")
    .aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ])
    .toArray();

  const byStatus: Record<string, number> = {};
  for (const row of bookingCounts) byStatus[row._id] = row.count;
  const totalBookings = bookingCounts.reduce((sum, row) => sum + row.count, 0);

  // Revenue shudhu verified (paid) transaction theke।
  const revenue = await db
    .collection<Transaction>("transactions")
    .aggregate<{ total: number; count: number }>([
      { $match: { status: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ])
    .toArray();

  const recent = await db
    .collection<Booking>("bookings")
    .find()
    .sort({ createdAt: -1 })
    .limit(5)
    .toArray();

  return {
    totalCustomers: byRole.customer ?? 0,
    totalManagers: byRole.manager ?? 0,
    totalAdmins: byRole.admin ?? 0,
    totalPackages,
    totalBookings,
    pendingBookings: byStatus.pending ?? 0,
    completedBookings: byStatus.completed ?? 0,
    totalRevenue: revenue[0]?.total ?? 0,
    successfulTransactions: revenue[0]?.count ?? 0,
    // Chart-er jonno status distribution।
    bookingStatusCounts: byStatus,
    recentBookings: await attachCustomerInfo(recent),
  };
}

// ---------- User management ----------

// role: "manager" ba "customer" list-e search + filter।
export async function listUsersByRole(role: UserRole, search?: string) {
  // Purono user-e role field nao thakte pare - tader customer dhori।
  const roleFilter: Record<string, unknown> =
    role === "customer"
      ? { $or: [{ role: "customer" }, { role: { $exists: false } }, { role: null }] }
      : { role };

  const conditions: Record<string, unknown>[] = [roleFilter];

  if (search) {
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    conditions.push({
      $or: [
        { name: { $regex: safe, $options: "i" } },
        { email: { $regex: safe, $options: "i" } },
      ],
    });
  }

  const filter = conditions.length === 1 ? conditions[0] : { $and: conditions };

  const result = await users().find(filter).sort({ createdAt: -1 }).toArray();
  return result.map(toSafeUser);
}

// User details page - info + associated packages/bookings count।
export async function getAdminUserDetails(userId: string) {
  if (!ObjectId.isValid(userId)) throw ApiError.badRequest("Invalid user id");

  const user = await users().findOne({ _id: new ObjectId(userId) });
  if (!user) throw ApiError.notFound("User not found");

  const role = (user.role ?? "customer").toLowerCase();
  const db = getDb();

  let packageCount = 0;
  let bookingCount = 0;

  if (role === "manager") {
    const packageIds = (
      await db.collection("packages").find({ managerId: user._id }).project({ _id: 1 }).toArray()
    ).map((pkg) => pkg._id);
    packageCount = packageIds.length;
    bookingCount = await db.collection("bookings").countDocuments({ packageId: { $in: packageIds } });
  } else {
    bookingCount = await db.collection("bookings").countDocuments({ customerId: user._id });
  }

  return {
    ...toSafeUser(user),
    disabled: Boolean(user.disabled),
    packageCount,
    bookingCount,
  };
}

// Manager account activate/deactivate (assignment-er part)।
export async function setManagerDisabled(adminId: string, userId: string, disabled: unknown) {
  if (!ObjectId.isValid(userId)) throw ApiError.badRequest("Invalid user id");

  // Admin nijer account bondho korte parbe na।
  if (userId === adminId) throw ApiError.badRequest("You cannot change your own account status");

  if (typeof disabled !== "boolean") {
    throw ApiError.badRequest("disabled must be true or false");
  }

  const target = await users().findOne({ _id: new ObjectId(userId) });
  if (!target) throw ApiError.notFound("User not found");

  if ((target.role ?? "customer").toLowerCase() !== "manager") {
    throw ApiError.badRequest("Only manager accounts can be activated or deactivated");
  }

  await users().updateOne({ _id: target._id }, { $set: { disabled, updatedAt: new Date() } });

  return { id: userId, disabled };
}

const ALLOWED_ROLES: UserRole[] = ["customer", "manager", "admin"];

// Role change - admin only, backend-ei shob niyom check hoy।
export async function updateUserRole(adminId: string, userId: string, role: unknown) {
  if (!ObjectId.isValid(userId)) throw ApiError.badRequest("Invalid user id");

  if (typeof role !== "string" || !ALLOWED_ROLES.includes(role as UserRole)) {
    throw ApiError.badRequest("Role must be one of: customer, manager, admin");
  }

  // Admin nijer admin access hariye felte parbe na।
  if (userId === adminId) {
    throw ApiError.badRequest("You cannot change your own role");
  }

  const target = await users().findOne({ _id: new ObjectId(userId) });
  if (!target) throw ApiError.notFound("User not found");

  await users().updateOne(
    { _id: target._id },
    { $set: { role, updatedAt: new Date() } }
  );

  return { id: userId, name: target.name ?? "", email: target.email ?? "", role };
}
