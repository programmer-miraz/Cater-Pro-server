import type { Request, Response } from "express";

import { checkRateLimit, createContactMessage } from "./contact.service.js";

// POST /api/v1/contact  { name, email, subject, message }
export async function createContact(req: Request, res: Response) {
  // req.ip Express-e set kora thake (rate limit-er jonno)।
  checkRateLimit(req.ip ?? "unknown");

  const created = await createContactMessage(req.body ?? {});

  res.status(201).json({
    success: true,
    message: "Message sent successfully",
    data: created,
  });
}
