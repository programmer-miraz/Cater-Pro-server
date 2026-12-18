import type { Request, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import { createCheckoutSession, verifyCheckoutSession } from "./payments.service.js";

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

// POST /api/v1/payments/verify  { sessionId }
export async function verifyPayment(req: Request, res: Response) {
  const result = await verifyCheckoutSession(currentCustomerId(req), (req.body ?? {}).sessionId);

  res.status(200).json({
    success: true,
    message: "Payment verified successfully",
    data: result,
  });
}
