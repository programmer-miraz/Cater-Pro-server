import type { Request, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import {
  cancelMyBooking,
  createBooking,
  getManagerBooking,
  getMyBooking,
  getMyStats,
  listManagerBookings,
  listMyBookings,
  updateManagerBookingStatus,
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

// ================= Manager booking handlers =================

// GET /api/v1/manager/bookings?status=&page=&limit=
export async function getManagerBookings(req: Request, res: Response) {
  const result = await listManagerBookings(currentManagerId(req), {
    page: toPageNumber(req.query.page, 1),
    limit: Math.min(20, toPageNumber(req.query.limit, 10)),
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    eventsOnly: req.query.events === "true",
  });

  res.status(200).json({
    success: true,
    message: "Booking requests fetched",
    data: result.items,
    meta: result.meta,
  });
}

// GET /api/v1/manager/bookings/:id
export async function getManagerBookingHandler(req: Request, res: Response) {
  const booking = await getManagerBooking(currentManagerId(req), String(req.params.id));
  res.status(200).json({ success: true, message: "Booking fetched", data: booking });
}

// PATCH /api/v1/manager/bookings/:id/status  { status: "confirmed" | "rejected" | ... }
export async function updateManagerBookingStatusHandler(req: Request, res: Response) {
  const booking = await updateManagerBookingStatus(
    currentManagerId(req),
    String(req.params.id),
    (req.body ?? {}).status
  );
  res.status(200).json({ success: true, message: "Booking status updated", data: booking });
}

// Manager module-er jonno - auth middleware user set kore.
function currentManagerId(req: Request): string {
  if (!req.authUser) throw ApiError.unauthorized();
  return req.authUser.id;
}
