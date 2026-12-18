import type { Request, Response } from "express";

import { getRevenueOverview, listAdminTransactions } from "./admin-transactions.service.js";

function toNumber(value: unknown): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// GET /api/v1/admin/transactions?search=&status=&page=&limit=
// meta.revenue -> currency onujai alada total।
export async function getTransactions(req: Request, res: Response) {
  const [result, revenue] = await Promise.all([
    listAdminTransactions({
      search: typeof req.query.search === "string" ? req.query.search.trim() : undefined,
      status: typeof req.query.status === "string" ? req.query.status : undefined,
      page: Math.max(1, toNumber(req.query.page) ?? 1),
      limit: Math.min(20, Math.max(1, toNumber(req.query.limit) ?? 10)),
    }),
    getRevenueOverview(),
  ]);

  res.status(200).json({
    success: true,
    message: "Transactions fetched",
    data: result.items,
    meta: { ...result.meta, revenue },
  });
}
