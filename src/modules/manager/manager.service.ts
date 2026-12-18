import { ObjectId } from "mongodb";

import { getDb } from "../../db/mongo.js";
import {
  attachCustomerInfo,
  getManagerPackageIds,
  type Booking,
  type BookingStatus,
} from "../bookings/bookings.service.js";

// Manager-er dashboard overview - sob number asol MongoDB theke.
export async function getManagerOverview(managerId: string) {
  const packageIds = await getManagerPackageIds(managerId);

  const bookings = getDb().collection<Booking>("bookings");

  const grouped = await bookings
    .aggregate<{ _id: BookingStatus; count: number }>([
      { $match: { packageId: { $in: packageIds } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ])
    .toArray();

  const byStatus: Record<string, number> = {};
  for (const row of grouped) byStatus[row._id] = row.count;

  const totalBookings = grouped.reduce((sum, row) => sum + row.count, 0);

  const recent = await bookings
    .find({ packageId: { $in: packageIds } })
    .sort({ createdAt: -1 })
    .limit(5)
    .toArray();

  return {
    totalPackages: packageIds.length,
    totalBookings,
    pending: byStatus.pending ?? 0,
    confirmed: byStatus.confirmed ?? 0,
    // Preparation + in progress = ongoing events.
    ongoing: (byStatus.preparation ?? 0) + (byStatus.in_progress ?? 0),
    completed: byStatus.completed ?? 0,
    rejected: byStatus.rejected ?? 0,
    cancelled: byStatus.cancelled ?? 0,
    recentBookings: await attachCustomerInfo(recent),
  };
}

// Transaction collection-er shape - payment module pore ei structure-e likhbe.
export type Transaction = {
  bookingId: ObjectId;
  customerId: ObjectId;
  transactionId: string;
  amount: number;
  method: string;
  status: "pending" | "paid" | "failed" | "refunded";
  createdAt: Date;
};

// Manager-er nijer booking-er transaction gulo - read only।
// Payment system ekhono nei, tai collection khali hole khali list-i ashe.
export async function listManagerTransactions(
  managerId: string,
  params: { page: number; limit: number }
) {
  const packageIds = await getManagerPackageIds(managerId);

  const bookingIds = (
    await getDb()
      .collection<Booking>("bookings")
      .find({ packageId: { $in: packageIds } })
      .project({ _id: 1 })
      .toArray()
  ).map((booking) => booking._id);

  const transactions = getDb().collection<Transaction>("transactions");
  const filter = { bookingId: { $in: bookingIds } };

  const total = await transactions.countDocuments(filter);

  const items = await transactions
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((params.page - 1) * params.limit)
    .limit(params.limit)
    .toArray();

  // Revenue shudhu verified (status: "paid") transaction theke.
  const revenue = await transactions
    .aggregate<{ total: number; count: number }>([
      { $match: { ...filter, status: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ])
    .toArray();

  return {
    items,
    meta: {
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
    summary: {
      totalRevenue: revenue[0]?.total ?? 0,
      successfulTransactions: revenue[0]?.count ?? 0,
    },
  };
}
