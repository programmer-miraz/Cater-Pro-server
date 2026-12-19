import { ObjectId, type Filter, type WithId } from "mongodb";

import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";
import type { Booking, BookingStatus } from "../bookings/bookings.service.js";

export type AdminBookingItem = Booking & {
  customer: { name: string; email: string } | null;
  manager: { name: string; email: string } | null;
};

const bookings = () => getDb().collection<Booking>("bookings");

const VALID_STATUSES: BookingStatus[] = [
  "pending",
  "confirmed",
  "preparation",
  "in_progress",
  "completed",
  "cancelled",
  "rejected",
];

type UserInfo = { _id: ObjectId; name?: string; email?: string };

// Customer ar package-er manager-er nam/email booking-er sathe jog kori।
async function enrich(items: WithId<Booking>[]): Promise<AdminBookingItem[]> {
  const db = getDb();

  const customerIds = [...new Set(items.map((b) => String(b.customerId)))]
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const packageIds = [...new Set(items.map((b) => String(b.packageId)))]
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const [customers, packages] = await Promise.all([
    db.collection<UserInfo>("user").find({ _id: { $in: customerIds } }).project({ name: 1, email: 1 }).toArray(),
    db.collection<{ _id: ObjectId; managerId?: ObjectId }>("packages").find({ _id: { $in: packageIds } }).project({ managerId: 1 }).toArray(),
  ]);

  const managerIds = packages
    .map((pkg) => pkg.managerId)
    .filter((id): id is ObjectId => id instanceof ObjectId);

  const managers = await db
    .collection<UserInfo>("user")
    .find({ _id: { $in: managerIds } })
    .project({ name: 1, email: 1 })
    .toArray();

  const customerMap = new Map(customers.map((u) => [String(u._id), { name: u.name ?? "", email: u.email ?? "" }]));
  const managerMap = new Map(managers.map((u) => [String(u._id), { name: u.name ?? "", email: u.email ?? "" }]));
  const packageManagerMap = new Map(
    packages.map((pkg) => [String(pkg._id), pkg.managerId ? String(pkg.managerId) : ""])
  );

  return items.map((booking) => ({
    ...booking,
    customer: customerMap.get(String(booking.customerId)) ?? null,
    manager: managerMap.get(packageManagerMap.get(String(booking.packageId)) ?? "") ?? null,
  }));
}

export async function listAdminBookings(params: {
  search?: string;
  status?: string;
  paymentStatus?: string;
  page: number;
  limit: number;
}) {
  const filter: Filter<Booking> = {};

  if (params.status) {
    if (!VALID_STATUSES.includes(params.status as BookingStatus)) {
      throw ApiError.badRequest("Invalid booking status filter");
    }
    filter.status = params.status as BookingStatus;
  }
  if (params.paymentStatus === "paid" || params.paymentStatus === "unpaid") {
    filter.paymentStatus = params.paymentStatus;
  }

  // Search: package name, ba customer-er nam/email।
  if (params.search) {
    const safe = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = { $regex: safe, $options: "i" };
    const matchingUsers = await getDb()
      .collection<UserInfo>("user")
      .find({ $or: [{ name: regex }, { email: regex }] })
      .project({ _id: 1 })
      .limit(100)
      .toArray();

    filter.$or = [
      { packageName: regex },
      { customerId: { $in: matchingUsers.map((u) => u._id) } },
    ];
  }

  const [total, items, grouped] = await Promise.all([
    bookings().countDocuments(filter),
    bookings()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((params.page - 1) * params.limit)
      .limit(params.limit)
      .toArray(),
    // Filter tab-e status-wise count dekhai (sob booking-er upor)।
    bookings()
      .aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);

  const counts: Record<string, number> = { all: 0 };
  for (const row of grouped) {
    counts[row._id] = row.count;
    counts.all += row.count;
  }

  return {
    items: await enrich(items),
    meta: {
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
      counts,
    },
  };
}

export async function getAdminBooking(bookingId: string) {
  if (!ObjectId.isValid(bookingId)) throw ApiError.badRequest("Invalid booking id");

  const found = await bookings().findOne({ _id: new ObjectId(bookingId) });
  if (!found) throw ApiError.notFound("Booking not found");

  return (await enrich([found]))[0];
}
