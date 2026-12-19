import type { Request, Response } from "express";

import {
  deleteAdminPackage,
  getAdminPackage,
  listAdminPackages,
  setPackageApproval,
  setPackageVisibility,
  updateAdminPackage,
} from "./admin-packages.service.js";

function toNumber(value: unknown): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// GET /api/v1/admin/packages?search=&category=&approval=&sort=&page=&limit=
export async function getPackages(req: Request, res: Response) {
  const result = await listAdminPackages({
    search: typeof req.query.search === "string" ? req.query.search.trim() : undefined,
    category: typeof req.query.category === "string" ? req.query.category : undefined,
    approval: typeof req.query.approval === "string" ? req.query.approval : undefined,
    sort: typeof req.query.sort === "string" ? req.query.sort : undefined,
    page: Math.max(1, toNumber(req.query.page) ?? 1),
    limit: Math.min(24, Math.max(1, toNumber(req.query.limit) ?? 9)),
  });

  res.status(200).json({
    success: true,
    message: "Packages fetched",
    data: result.items,
    meta: result.meta,
  });
}

// GET /api/v1/admin/packages/:id
export async function getPackage(req: Request, res: Response) {
  const found = await getAdminPackage(String(req.params.id));
  res.status(200).json({ success: true, message: "Package fetched", data: found });
}

// PATCH /api/v1/admin/packages/:id  (full/partial field edit)
export async function updatePackage(req: Request, res: Response) {
  const updated = await updateAdminPackage(String(req.params.id), req.body ?? {});
  res.status(200).json({ success: true, message: "Package updated", data: updated });
}

// PATCH /api/v1/admin/packages/:id/approval  { approval: "approved" | "rejected" }
export async function changeApproval(req: Request, res: Response) {
  const updated = await setPackageApproval(String(req.params.id), (req.body ?? {}).approval);
  res.status(200).json({ success: true, message: "Package approval updated", data: updated });
}

// PATCH /api/v1/admin/packages/:id/visibility  { visible: boolean }
export async function changeVisibility(req: Request, res: Response) {
  const updated = await setPackageVisibility(String(req.params.id), (req.body ?? {}).visible);
  res.status(200).json({ success: true, message: "Package visibility updated", data: updated });
}

// DELETE /api/v1/admin/packages/:id
export async function removePackage(req: Request, res: Response) {
  const result = await deleteAdminPackage(String(req.params.id));

  res.status(200).json({
    success: true,
    message: result.archived
      ? "Package has bookings, so it was archived (hidden) instead of deleted"
      : "Package deleted",
    data: result,
  });
}
