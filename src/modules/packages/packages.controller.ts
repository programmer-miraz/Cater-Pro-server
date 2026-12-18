import type { Request, Response } from "express";

import { listCategories, listPackages, getPackageById } from "./packages.service.js";

function toNumber(value: unknown): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// GET /api/v1/packages?search=&category=&minPrice=&maxPrice=&sort=&page=&limit=
export async function getPackages(req: Request, res: Response) {
  const page = Math.max(1, toNumber(req.query.page) ?? 1);
  const requestedLimit = toNumber(req.query.limit) ?? 9;
  const limit = Math.min(24, Math.max(1, requestedLimit));

  const result = await listPackages({
    search: typeof req.query.search === "string" ? req.query.search.trim() : undefined,
    category: typeof req.query.category === "string" ? req.query.category : undefined,
    minPrice: toNumber(req.query.minPrice),
    maxPrice: toNumber(req.query.maxPrice),
    sort: typeof req.query.sort === "string" ? req.query.sort : undefined,
    page,
    limit,
  });

  res.status(200).json({
    success: true,
    message: "Packages fetched",
    data: result.items,
    meta: result.meta,
  });
}

// GET /api/v1/packages/categories
export async function getCategories(_req: Request, res: Response) {
  const categories = await listCategories();
  res.status(200).json({ success: true, message: "Categories fetched", data: categories });
}

// GET /api/v1/packages/:id
export async function getPackage(req: Request, res: Response) {
  const found = await getPackageById(String(req.params.id));
  res.status(200).json({ success: true, message: "Package fetched", data: found });
}
