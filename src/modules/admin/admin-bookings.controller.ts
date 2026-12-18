import type { Request, Response } from "express";

import { getAdminBooking, listAdminBookings } from "./admin-bookings.service.js";

function toNumber(value: unknown): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// GET /api/v1/admin/bookings?search=&status=&paymentStatus=&page=&limit=
export async function getBookings(req: Request, res: Response) {
  const result = await listAdminBookings({
    search: typeof req.query.search === "string" ? req.query.search.trim() : undefined,
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    paymentStatus: typeof req.query.paymentStatus === "string" ? req.query.paymentStatus : undefined,
    page: Math.max(1, toNumber(req.query.page) ?? 1),
    limit: Math.min(20, Math.max(1, toNumber(req.query.limit) ?? 10)),
  });

  res.status(200).json({
    success: true,
    message: "Bookings fetched",
    data: result.items,
    meta: result.meta,
  });
}

// GET /api/v1/admin/bookings/:id
export async function getBooking(req: Request, res: Response) {
  const booking = await getAdminBooking(String(req.params.id));
  res.status(200).json({ success: true, message: "Booking fetched", data: booking });
}
