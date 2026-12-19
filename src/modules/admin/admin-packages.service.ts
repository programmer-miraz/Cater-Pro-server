import { ObjectId, type Filter, type Sort } from "mongodb";

import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";
import {
  validatePackageInput,
  type CateringPackage,
  type PackageInput,
} from "../packages/packages.service.js";

const packages = () => getDb().collection<CateringPackage>("packages");

export type AdminPackageListItem = CateringPackage & {
  manager: { name: string; email: string } | null;
};

type ManagerInfo = { _id: ObjectId; name?: string; email?: string };

// Manager-er nam/email package-er sathe jog kori।
async function attachManagerInfo(
  items: Array<CateringPackage & { _id: ObjectId }>
): Promise<AdminPackageListItem[]> {
  const managerIds = [
    ...new Set(items.filter((p) => p.managerId).map((p) => String(p.managerId))),
  ]
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const managers = await getDb()
    .collection<ManagerInfo>("user")
    .find({ _id: { $in: managerIds } })
    .project({ name: 1, email: 1 })
    .toArray();

  const byId = new Map(
    managers.map((m) => [String(m._id), { name: m.name ?? "", email: m.email ?? "" }])
  );

  return items.map((pkg) => ({
    ...pkg,
    manager: pkg.managerId ? (byId.get(String(pkg.managerId)) ?? null) : null,
  }));
}

export type AdminPackageQuery = {
  search?: string;
  category?: string;
  approval?: string;
  sort?: string;
  page: number;
  limit: number;
};

export async function listAdminPackages(params: AdminPackageQuery) {
  // Admin sob package dekhe - visible filter nei।
  const filter: Filter<CateringPackage> = {};

  if (params.search) {
    const safe = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: safe, $options: "i" };
  }
  if (params.category) filter.category = params.category;

  if (params.approval === "pending" || params.approval === "rejected") {
    filter.approvalStatus = params.approval;
  } else if (params.approval === "approved") {
    filter.$or = [{ approvalStatus: "approved" }, { approvalStatus: { $exists: false } }];
  }

  const sortOptions: Record<string, Sort> = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    price_asc: { pricePerPerson: 1 },
    price_desc: { pricePerPerson: -1 },
  };
  const sort = sortOptions[params.sort ?? "newest"] ?? sortOptions.newest;

  const [total, items, allCount, pendingCount, approvedCount, rejectedCount] = await Promise.all([
    packages().countDocuments(filter),
    packages()
      .find(filter)
      .sort(sort)
      .skip((params.page - 1) * params.limit)
      .limit(params.limit)
      .toArray(),
    // Filter tab gulote dekhano count - shob package-er upor।
    packages().countDocuments({}),
    packages().countDocuments({ approvalStatus: "pending" }),
    packages().countDocuments({ $or: [{ approvalStatus: "approved" }, { approvalStatus: { $exists: false } }] }),
    packages().countDocuments({ approvalStatus: "rejected" }),
  ]);

  return {
    items: await attachManagerInfo(items),
    meta: {
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
      counts: {
        all: allCount,
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
      },
    },
  };
}

export async function getAdminPackage(packageId: string) {
  if (!ObjectId.isValid(packageId)) throw ApiError.badRequest("Invalid package id");

  const found = await packages().findOne({ _id: new ObjectId(packageId) });
  if (!found) throw ApiError.notFound("Package not found");

  return (await attachManagerInfo([found]))[0];
}

// Approve / reject - manager nijer package approve korte parbe na (admin-only route)।
export async function setPackageApproval(packageId: string, approval: unknown) {
  if (!ObjectId.isValid(packageId)) throw ApiError.badRequest("Invalid package id");

  if (approval !== "approved" && approval !== "rejected") {
    throw ApiError.badRequest("Approval must be 'approved' or 'rejected'");
  }

  const result = await packages().updateOne(
    { _id: new ObjectId(packageId) },
    { $set: { approvalStatus: approval, updatedAt: new Date() } }
  );

  if (result.matchedCount === 0) throw ApiError.notFound("Package not found");
  return getAdminPackage(packageId);
}

export async function setPackageVisibility(packageId: string, visible: unknown) {
  if (!ObjectId.isValid(packageId)) throw ApiError.badRequest("Invalid package id");
  if (typeof visible !== "boolean") throw ApiError.badRequest("visible must be true or false");

  const result = await packages().updateOne(
    { _id: new ObjectId(packageId) },
    { $set: { visible, updatedAt: new Date() } }
  );

  if (result.matchedCount === 0) throw ApiError.notFound("Package not found");
  return getAdminPackage(packageId);
}

// Admin package edit - manager-er moto same validation hoy।
export async function updateAdminPackage(packageId: string, input: PackageInput) {
  if (!ObjectId.isValid(packageId)) throw ApiError.badRequest("Invalid package id");

  const data = validatePackageInput(input, true);
  if (Object.keys(data).length === 0) throw ApiError.badRequest("No fields to update");

  const result = await packages().updateOne(
    { _id: new ObjectId(packageId) },
    { $set: { ...data, updatedAt: new Date() } }
  );

  if (result.matchedCount === 0) throw ApiError.notFound("Package not found");
  return getAdminPackage(packageId);
}

// Inappropriate package remove - booking history thakle hide kori।
export async function deleteAdminPackage(packageId: string) {
  if (!ObjectId.isValid(packageId)) throw ApiError.badRequest("Invalid package id");

  const found = await packages().findOne({ _id: new ObjectId(packageId) });
  if (!found) throw ApiError.notFound("Package not found");

  const bookingCount = await getDb()
    .collection("bookings")
    .countDocuments({ packageId: found._id });

  if (bookingCount > 0) {
    await packages().updateOne(
      { _id: found._id },
      { $set: { visible: false, updatedAt: new Date() } }
    );
    return { deleted: false, archived: true, bookingCount };
  }

  await packages().deleteOne({ _id: found._id });
  return { deleted: true, archived: false, bookingCount: 0 };
}
