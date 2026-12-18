import type { Request, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import {
  cancelMyBooking,
  createBooking,
  getMyBooking,
  getMyStats,
  listMyBookings,
} from "./bookings.service.js";

// requireAuth middleware user set kore - tai ekhane always thakbe.
function currentUserId(req: Request): string {
  if (!req.authUser) throw ApiError.unauthorized();
  return req.authUser.id;
}

function toPageNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : fallback;
}

// POST /api/v1/bookings
export async function createBookingHandler(req: Request, res: Response) {
  const booking = await createBooking(currentUserId(req), req.body ?? {});
  res.status(201).json({
    success: true,
    message: "Booking request submitted successfully",
    data: booking,
  });
}

// GET /api/v1/bookings/my?status=&page=&limit=
export async function getMyBookings(req: Request, res: Response) {
  const result = await listMyBookings(currentUserId(req), {
    page: toPageNumber(req.query.page, 1),
    limit: Math.min(20, toPageNumber(req.query.limit, 10)),
    status: typeof req.query.status === "string" ? req.query.status : undefined,
  });

  res.status(200).json({
    success: true,
    message: "Bookings fetched",
    data: result.items,
    meta: result.meta,
  });
}

// GET /api/v1/bookings/my/stats
export async function getMyStatsHandler(req: Request, res: Response) {
  const stats = await getMyStats(currentUserId(req));
  res.status(200).json({ success: true, message: "Stats fetched", data: stats });
}

// GET /api/v1/bookings/my/:id
export async function getMyBookingHandler(req: Request, res: Response) {
  const booking = await getMyBooking(currentUserId(req), String(req.params.id));
  res.status(200).json({ success: true, message: "Booking fetched", data: booking });
}

// PATCH /api/v1/bookings/my/:id/cancel
export async function cancelMyBookingHandler(req: Request, res: Response) {
  const booking = await cancelMyBooking(currentUserId(req), String(req.params.id));
  res.status(200).json({ success: true, message: "Booking cancelled", data: booking });
}
