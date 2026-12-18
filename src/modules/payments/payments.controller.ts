import type { Request, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import {
  createCheckoutSession,
  listMyTransactions,
  verifyCheckoutSession,
} from "./payments.service.js";

function currentCustomerId(req: Request): string {
  if (!req.authUser) throw ApiError.unauthorized();
  return req.authUser.id;
}

// POST /api/v1/payments/checkout  { bookingId }
export async function createCheckout(req: Request, res: Response) {
  const result = await createCheckoutSession(currentCustomerId(req), (req.body ?? {}).bookingId);

  res.status(201).json({
    success: true,
    message: "Checkout session created",
    data: result,
  });
}

// GET /api/v1/payments/my?page=&limit=
export async function getMyTransactions(req: Request, res: Response) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 10));

  const result = await listMyTransactions(currentCustomerId(req), { page, limit });

  res.status(200).json({
    success: true,
    message: "Transactions fetched",
    data: result.items,
    meta: result.meta,
  });
}

// POST /api/v1/payments/verify  { sessionId }
export async function verifyPayment(req: Request, res: Response) {
  const result = await verifyCheckoutSession(currentCustomerId(req), (req.body ?? {}).sessionId);

  res.status(200).json({
    success: true,
    message: "Payment verified successfully",
    data: result,
  });
}
