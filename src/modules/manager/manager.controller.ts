import type { Request, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import { getManagerOverview, listManagerTransactions } from "./manager.service.js";

function currentManagerId(req: Request): string {
  if (!req.authUser) throw ApiError.unauthorized();
  return req.authUser.id;
}

function toPageNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : fallback;
}

// GET /api/v1/manager/overview
export async function getOverview(req: Request, res: Response) {
  const overview = await getManagerOverview(currentManagerId(req));
  res.status(200).json({ success: true, message: "Overview fetched", data: overview });
}

// GET /api/v1/manager/transactions
export async function getTransactions(req: Request, res: Response) {
  const result = await listManagerTransactions(currentManagerId(req), {
    page: toPageNumber(req.query.page, 1),
    limit: Math.min(20, toPageNumber(req.query.limit, 10)),
  });

  res.status(200).json({
    success: true,
    message: "Transactions fetched",
    data: result.items,
    meta: { ...result.meta, summary: result.summary },
  });
}
