import type { Request, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import {
  createReview,
  getLatestReviews,
  getPackageReviews,
  getReviewByBooking,
} from "./reviews.service.js";

// POST /api/v1/reviews  { bookingId, rating, comment }
export async function createReviewHandler(req: Request, res: Response) {
  if (!req.authUser) throw ApiError.unauthorized();
  const { bookingId, rating, comment } = req.body ?? {};

  const created = await createReview(req.authUser.id, req.authUser.name || "Customer", {
    bookingId,
    rating,
    comment,
  });

  res.status(201).json({ success: true, message: "Review submitted", data: created });
}

// GET /api/v1/reviews/booking/:bookingId (customer)
export async function getMyBookingReview(req: Request, res: Response) {
  if (!req.authUser) throw ApiError.unauthorized();
  const review = await getReviewByBooking(req.authUser.id, String(req.params.bookingId));
  res.status(200).json({ success: true, message: "Review fetched", data: review });
}

// GET /api/v1/reviews/package/:packageId (public)
export async function getReviewsForPackage(req: Request, res: Response) {
  const result = await getPackageReviews(String(req.params.packageId));
  res.status(200).json({ success: true, message: "Reviews fetched", data: result });
}

// GET /api/v1/reviews/latest?limit=6 (public - homepage testimonials)
export async function getLatestReviewsHandler(req: Request, res: Response) {
  const requested = Number(req.query.limit);
  const limit = Number.isFinite(requested) && requested >= 1 ? Math.min(6, Math.floor(requested)) : 3;

  const items = await getLatestReviews(limit);
  res.status(200).json({ success: true, message: "Latest reviews fetched", data: items });
}
