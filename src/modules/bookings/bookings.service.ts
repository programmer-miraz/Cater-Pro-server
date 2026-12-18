import { ObjectId, type Filter } from "mongodb";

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
    recentBookings,
  };
}
