import { ObjectId } from "mongodb";

import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";
import type { Booking } from "../bookings/bookings.service.js";

export type Review = {
  bookingId: ObjectId;
  packageId: ObjectId;
  customerId: ObjectId;
  customerName: string;
  packageName: string;
  rating: number;
  comment: string;
  createdAt: Date;
};

const reviews = () => getDb().collection<Review>("reviews");

// POST /reviews - shudhu completed + paid booking-er jonno, ekbar-i।
export async function createReview(
  customerId: string,
  customerName: string,
  input: { bookingId?: unknown; rating?: unknown; comment?: unknown }
) {
  const bookingId = typeof input.bookingId === "string" ? input.bookingId : "";
  if (!ObjectId.isValid(bookingId)) throw ApiError.badRequest("Invalid booking id");

  // Nijer booking kina check।
  const booking = await getDb()
    .collection<Booking>("bookings")
    .findOne({ _id: new ObjectId(bookingId), customerId: new ObjectId(customerId) });

  if (!booking) throw ApiError.notFound("Booking not found");

  // Review shudhu event completed ar payment paid howar por।
  if (booking.status !== "completed") {
    throw ApiError.badRequest("You can review only after the event is completed");
  }
  if (booking.paymentStatus !== "paid") {
    throw ApiError.badRequest("You can review after the payment is completed");
  }

  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw ApiError.badRequest("Rating must be a whole number between 1 and 5");
  }

  const comment = typeof input.comment === "string" ? input.comment.trim() : "";
  if (comment.length < 3 || comment.length > 500) {
    throw ApiError.badRequest("Comment must be between 3 and 500 characters");
  }

  // Ek booking-e ekta-i review।
  const existing = await reviews().findOne({ bookingId: booking._id });
  if (existing) throw ApiError.badRequest("You already reviewed this booking");

  const doc: Review = {
    bookingId: booking._id,
    packageId: booking.packageId,
    customerId: new ObjectId(customerId),
    customerName,
    packageName: booking.packageName,
    rating,
    comment,
    createdAt: new Date(),
  };

  const result = await reviews().insertOne(doc);
  return { ...doc, _id: result.insertedId };
}

// Booking-e age theke review ache kina (form hide/show korar jonno)।
export async function getReviewByBooking(customerId: string, bookingId: string) {
  if (!ObjectId.isValid(bookingId)) throw ApiError.badRequest("Invalid booking id");

  const found = await reviews().findOne({
    bookingId: new ObjectId(bookingId),
    customerId: new ObjectId(customerId),
  });

  if (!found) throw ApiError.notFound("No review for this booking");
  return found;
}

// Package details page-er jonno।
export async function getPackageReviews(packageId: string) {
  if (!ObjectId.isValid(packageId)) throw ApiError.badRequest("Invalid package id");

  const items = await reviews()
    .find({ packageId: new ObjectId(packageId) })
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray();

  const average =
    items.length > 0 ? items.reduce((sum, item) => sum + item.rating, 0) / items.length : 0;

  return {
    items,
    averageRating: Math.round(average * 10) / 10,
    total: items.length,
  };
}

// Homepage testimonials - latest review gulo (fake kichu na)।
export async function getLatestReviews(limit = 3) {
  return reviews().find().sort({ createdAt: -1 }).limit(Math.min(limit, 6)).toArray();
}
