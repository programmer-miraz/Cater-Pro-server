import { ObjectId, type Filter, type WithId } from "mongodb";

import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";
import type { Booking } from "../bookings/bookings.service.js";
import type { Transaction } from "../payments/payments.service.js";

export type CurrencyRevenue = { currency: string; total: number; count: number };

export type AdminTransactionItem = Transaction & {
  id: string;
  customer: { name: string; email: string } | null;
  manager: { name: string; email: string } | null;
  packageName: string | null;
  bookingRef: string | null;
};

const transactions = () => getDb().collection<Transaction>("transactions");

type UserInfo = { _id: ObjectId; name?: string; email?: string };

// Revenue: shudhu verified "paid" transaction theke।
// Currency onujai alada kori - vul kore USD ar BDT ek sathe jog kori na।
export async function getRevenueOverview(): Promise<CurrencyRevenue[]> {
  const rows = await transactions()
    .aggregate<{ _id: string; total: number; count: number }>([
      { $match: { status: "paid" } },
      { $group: { _id: "$currency", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ])
    .toArray();

  return rows.map((row) => ({
    currency: String(row._id ?? "unknown").toUpperCase(),
    total: row.total,
    count: row.count,
  }));
}

async function enrich(items: WithId<Transaction>[]): Promise<AdminTransactionItem[]> {
  const db = getDb();

  const bookingIds = [...new Set(items.map((tx) => String(tx.bookingId)))]
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const bookings = await db
    .collection<Booking>("bookings")
    .find({ _id: { $in: bookingIds } })
    .project({ customerId: 1, packageId: 1, packageName: 1 })
    .toArray();

  const packageIds = [...new Set(bookings.map((b) => String(b.packageId)))]
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const packages = await db
    .collection<{ _id: ObjectId; managerId?: ObjectId }>("packages")
    .find({ _id: { $in: packageIds } })
    .project({ managerId: 1 })
    .toArray();

  const userIds = [
    ...new Set([
      ...bookings.map((b) => String(b.customerId)),
      ...packages.map((p) => String(p.managerId ?? "")),
    ]),
  ]
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const users = await db
    .collection<UserInfo>("user")
    .find({ _id: { $in: userIds } })
    .project({ name: 1, email: 1 })
    .toArray();

  const userMap = new Map(users.map((u) => [String(u._id), { name: u.name ?? "", email: u.email ?? "" }]));
  const bookingMap = new Map(bookings.map((b) => [String(b._id), b]));
  const packageManagerMap = new Map(packages.map((p) => [String(p._id), String(p.managerId ?? "")]));

  return items.map((tx) => {
    const booking = bookingMap.get(String(tx.bookingId));
    const managerId = booking ? packageManagerMap.get(String(booking.packageId)) : "";

    return {
      ...tx,
      id: String(tx._id),
      customer: booking ? (userMap.get(String(booking.customerId)) ?? null) : null,
      manager: managerId ? (userMap.get(managerId) ?? null) : null,
      packageName: booking?.packageName ?? null,
      bookingRef: booking ? String(booking._id).slice(-8).toUpperCase() : null,
    };
  });
}

export async function listAdminTransactions(params: {
  search?: string;
  status?: string;
  page: number;
  limit: number;
}) {
  const filter: Filter<Transaction> = {};

  if (params.status) {
    if (!["paid", "pending", "failed", "refunded"].includes(params.status)) {
      throw ApiError.badRequest("Invalid transaction status filter");
    }
    filter.status = params.status as Transaction["status"];
  }

  if (params.search) {
    const safe = params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = { $regex: safe, $options: "i" };
    filter.$or = [{ transactionId: regex }, { paymentIntentId: regex }];
  }

  const [total, items, grouped] = await Promise.all([
    transactions().countDocuments(filter),
    transactions()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((params.page - 1) * params.limit)
      .limit(params.limit)
      .toArray(),
    // Filter tab-er status-wise count।
    transactions()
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
