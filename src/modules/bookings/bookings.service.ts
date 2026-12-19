import { ObjectId, type Filter, type WithId } from "mongodb";

import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";
import { getPackageById } from "../packages/packages.service.js";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "preparation"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "rejected";

export type Booking = {
  customerId: ObjectId;
  packageId: ObjectId;
  // Booking-er somoy package-er snapshot (package pore edit/delete holeo record thik thake).
  packageName: string;
  packageImage?: string;
  packagePricePerPerson: number;
  businessName?: string;
  eventType: string;
  eventDate: Date;
  eventLocation: string;
  guestCount: number;
  specialRequirements?: string;
  // Total shudhu backend-e calculate hoy: package price × guest count.
  totalAmount: number;
  status: BookingStatus;
  // Payment bhobisshotyo task-e - ekhon shudhu "unpaid".
  paymentStatus: "unpaid" | "paid";
  createdAt: Date;
  updatedAt: Date;
};

export type CreateBookingInput = {
  packageId?: unknown;
  eventType?: unknown;
  eventDate?: unknown;
  eventLocation?: unknown;
  guestCount?: unknown;
  specialRequirements?: unknown;
};

const bookings = () => getDb().collection<Booking>("bookings");

function asText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw ApiError.badRequest(`${field} is required`);
  }
  const text = value.trim();
  if (text.length > maxLength) {
    throw ApiError.badRequest(`${field} must be at most ${maxLength} characters`);
  }
  return text;
}

// Frontend theke asha data validate kori. Price/total kokhono input theke nei na.
function validateCreateInput(input: CreateBookingInput) {
  const packageId = asText(input.packageId, "packageId", 50);
  if (!ObjectId.isValid(packageId)) throw ApiError.badRequest("Invalid package id");

  const eventType = asText(input.eventType, "Event type", 100);
  const eventLocation = asText(input.eventLocation, "Event location", 200);

  const guestCount = Number(input.guestCount);
  if (!Number.isInteger(guestCount) || guestCount < 1) {
    throw ApiError.badRequest("Guest count must be a positive whole number");
  }

  if (typeof input.eventDate !== "string" || input.eventDate.trim() === "") {
    throw ApiError.badRequest("Event date is required");
  }
  const eventDate = new Date(input.eventDate);
  if (Number.isNaN(eventDate.getTime())) throw ApiError.badRequest("Invalid event date");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (eventDate < today) throw ApiError.badRequest("Event date cannot be in the past");

  const specialRequirements =
    typeof input.specialRequirements === "string" && input.specialRequirements.trim() !== ""
      ? input.specialRequirements.trim().slice(0, 1000)
      : undefined;

  return { packageId, eventType, eventLocation, guestCount, eventDate, specialRequirements };
}

export async function createBooking(customerId: string, input: CreateBookingInput) {
  const data = validateCreateInput(input);

  // Package MongoDB theke ashe - frontend-er price trust kori na.
  const pkg = await getPackageById(data.packageId);

  if (data.guestCount < pkg.minGuests) {
    throw ApiError.badRequest(`This package requires at least ${pkg.minGuests} guests`);
  }

  // Total shudhu backend-e: asol package price × guest count.
  const totalAmount = pkg.pricePerPerson * data.guestCount;

  const now = new Date();
  const booking: Booking = {
    customerId: new ObjectId(customerId),
    packageId: pkg._id,
    packageName: pkg.name,
    packageImage: pkg.image,
    packagePricePerPerson: pkg.pricePerPerson,
    businessName: pkg.businessName,
    eventType: data.eventType,
    eventDate: data.eventDate,
    eventLocation: data.eventLocation,
    guestCount: data.guestCount,
    specialRequirements: data.specialRequirements,
    totalAmount,
    status: "pending",
    paymentStatus: "unpaid",
    createdAt: now,
    updatedAt: now,
  };

  const result = await bookings().insertOne(booking);
  return { ...booking, _id: result.insertedId };
}

export async function listMyBookings(
  customerId: string,
  params: { page: number; limit: number; status?: string }
) {
  const filter: Filter<Booking> = { customerId: new ObjectId(customerId) };
  if (params.status) filter.status = params.status as BookingStatus;

  const total = await bookings().countDocuments(filter);
  const items = await bookings()
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((params.page - 1) * params.limit)
    .limit(params.limit)
    .toArray();

  return {
    items,
    meta: {
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export async function getMyBooking(customerId: string, bookingId: string) {
  if (!ObjectId.isValid(bookingId)) throw ApiError.badRequest("Invalid booking id");

  // customerId filter-e ache - onno customer-er booking kibhabeo ferot pabe na.
  const found = await bookings().findOne({
    _id: new ObjectId(bookingId),
    customerId: new ObjectId(customerId),
  });

  if (!found) throw ApiError.notFound("Booking not found");
  return found;
}

export async function cancelMyBooking(customerId: string, bookingId: string) {
  const booking = await getMyBooking(customerId, bookingId);

  // Assignment onujai shudhu pending request cancel kora jay.
  if (booking.status !== "pending") {
    throw ApiError.badRequest("Only pending booking requests can be cancelled");
  }

  await bookings().updateOne(
    { _id: booking._id },
    { $set: { status: "cancelled", updatedAt: new Date() } }
  );

  return { ...booking, status: "cancelled" as BookingStatus };
}

// Dashboard overview-er jonno statistics - aggregation diye.
export async function getMyStats(customerId: string) {
  const customer = new ObjectId(customerId);

  const grouped = await bookings()
    .aggregate<{ _id: BookingStatus; count: number }>([
      { $match: { customerId: customer } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ])
    .toArray();

  const byStatus: Record<string, number> = {};
  for (const row of grouped) byStatus[row._id] = row.count;

  const total = grouped.reduce((sum, row) => sum + row.count, 0);

  const recentBookings = await bookings()
    .find({ customerId: customer })
    .sort({ createdAt: -1 })
    .limit(5)
    .toArray();

  return {
    totalBookings: total,
    pending: byStatus.pending ?? 0,
    confirmed: (byStatus.confirmed ?? 0) + (byStatus.preparation ?? 0) + (byStatus.in_progress ?? 0),
    completed: byStatus.completed ?? 0,
    cancelled: byStatus.cancelled ?? 0,
    rejected: byStatus.rejected ?? 0,
    // Filter tab-e "koita pending, koita preparation" dekhano jonno sob status-er count।
    statusCounts: byStatus,
    recentBookings,
  };
}

// ================= Manager booking management =================

// Assignment-er lifecycle: kon status theke kon status-e jawa jay.
// Manager shudhu ei transition gulo korte parbe.
const MANAGER_TRANSITIONS: Record<string, BookingStatus[]> = {
  pending: ["confirmed", "rejected"],
  confirmed: ["preparation"],
  preparation: ["in_progress"],
  in_progress: ["completed"],
};

// Manager-er package id gulo - ei package-e asha booking-i tar.
export async function getManagerPackageIds(managerId: string) {
  const owned = await getDb()
    .collection("packages")
    .find({ managerId: new ObjectId(managerId) })
    .project({ _id: 1 })
    .toArray();

  return owned.map((pkg) => pkg._id);
}

export type BookingWithCustomer = Booking & {
  customer: { name: string; email: string } | null;
};

// Booking-er sathe customer-er nam/email jog kori (manager page-e dekhanor jonno).
export async function attachCustomerInfo(
  items: WithId<Booking>[]
): Promise<BookingWithCustomer[]> {
  const customerIds = [...new Set(items.map((b) => String(b.customerId)))]
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const customers = await getDb()
    .collection<{ _id: ObjectId; name?: string; email?: string }>("user")
    .find({ _id: { $in: customerIds } })
    .project({ name: 1, email: 1 })
    .toArray();

  const byId = new Map(
    customers.map((c) => [String(c._id), { name: c.name ?? "", email: c.email ?? "" }])
  );

  return items.map((booking) => ({
    ...booking,
    customer: byId.get(String(booking.customerId)) ?? null,
  }));
}

// Event lifecycle-er status gulo (pending/cancelled/rejected bade).
const EVENT_STATUSES: BookingStatus[] = ["confirmed", "preparation", "in_progress", "completed"];

export async function listManagerBookings(
  managerId: string,
  params: { status?: string; eventsOnly?: boolean; page: number; limit: number }
) {
  const packageIds = await getManagerPackageIds(managerId);

  const filter: Filter<Booking> = { packageId: { $in: packageIds } };
  if (params.eventsOnly) {
    filter.status = { $in: EVENT_STATUSES };
  } else if (params.status) {
    filter.status = params.status as BookingStatus;
  }

  const [total, items, grouped] = await Promise.all([
    bookings().countDocuments(filter),
    bookings()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((params.page - 1) * params.limit)
      .limit(params.limit)
      .toArray(),
    // Filter tab-er status-wise count (nijer package-er booking)।
    bookings()
      .aggregate<{ _id: string; count: number }>([
        { $match: { packageId: { $in: packageIds } } },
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
    items: await attachCustomerInfo(items),
    meta: {
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
      counts,
    },
  };
}

// Booking-er package-ta ei manager-er kina seta check kori.
// Na hole 404 - onno manager-er booking chere dei na.
async function findManagerBooking(managerId: string, bookingId: string) {
  if (!ObjectId.isValid(bookingId)) throw ApiError.badRequest("Invalid booking id");

  const booking = await bookings().findOne({ _id: new ObjectId(bookingId) });
  if (!booking) throw ApiError.notFound("Booking not found");

  const pkg = await getDb()
    .collection("packages")
    .findOne({ _id: booking.packageId }, { projection: { managerId: 1 } });

  if (!pkg?.managerId || String(pkg.managerId) !== managerId) {
    throw ApiError.notFound("Booking not found");
  }

  return booking;
}

export async function getManagerBooking(managerId: string, bookingId: string) {
  const booking = await findManagerBooking(managerId, bookingId);
  return (await attachCustomerInfo([booking]))[0];
}

// Accept/reject ar event progress - sob ek-i jayga theke valid transition diye.
export async function updateManagerBookingStatus(
  managerId: string,
  bookingId: string,
  targetStatus: unknown
) {
  const booking = await findManagerBooking(managerId, bookingId);

  const status = typeof targetStatus === "string" ? targetStatus : "";
  const allowed = MANAGER_TRANSITIONS[booking.status] ?? [];

  if (!allowed.includes(status as BookingStatus)) {
    throw ApiError.badRequest(
      `Cannot change booking status from "${booking.status}" to "${status || "unknown"}"`
    );
  }

  // paymentStatus ei function kokhono chhoy na - payment alada module-er kaj.
  await bookings().updateOne(
    { _id: booking._id },
    { $set: { status: status as BookingStatus, updatedAt: new Date() } }
  );

  return { ...booking, status: status as BookingStatus };
}
