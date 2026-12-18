import type { Request, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import {
  createManagerPackage,
  deleteManagerPackage,
  getManagerPackage,
  getPackageById,
  listCategories,
  listManagerPackages,
  listPackages,
  updateManagerPackage,
} from "./packages.service.js";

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

// ================= Manager package handlers =================

// requireAuth middleware user set kore - tai ekhane always thakbe.
function currentManagerId(req: Request): string {
  if (!req.authUser) throw ApiError.unauthorized();
  return req.authUser.id;
}

// GET /api/v1/manager/packages
export async function getManagerPackages(req: Request, res: Response) {
  const items = await listManagerPackages(currentManagerId(req));
  res.status(200).json({ success: true, message: "Your packages fetched", data: items });
}

// POST /api/v1/manager/packages
export async function createManagerPackageHandler(req: Request, res: Response) {
  const created = await createManagerPackage(currentManagerId(req), req.body ?? {});
  res.status(201).json({ success: true, message: "Package created", data: created });
}

// GET /api/v1/manager/packages/:id
export async function getManagerPackageHandler(req: Request, res: Response) {
  const found = await getManagerPackage(currentManagerId(req), String(req.params.id));
  res.status(200).json({ success: true, message: "Package fetched", data: found });
}

// PATCH /api/v1/manager/packages/:id
export async function updateManagerPackageHandler(req: Request, res: Response) {
  const updated = await updateManagerPackage(
    currentManagerId(req),
    String(req.params.id),
    req.body ?? {}
  );
  res.status(200).json({ success: true, message: "Package updated", data: updated });
}

// DELETE /api/v1/manager/packages/:id
export async function deleteManagerPackageHandler(req: Request, res: Response) {
  const result = await deleteManagerPackage(currentManagerId(req), String(req.params.id));
  res.status(200).json({
    success: true,
    message: result.archived
      ? "Package has bookings, so it was archived (hidden) instead of deleted"
      : "Package deleted",
    data: result,
  });
}
