import type { Request, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import { getAdminOverview, listUsersByRole, updateUserRole } from "./admin.service.js";

function currentAdminId(req: Request): string {
  if (!req.authUser) throw ApiError.unauthorized();
  return req.authUser.id;
}

function searchQuery(req: Request): string | undefined {
  return typeof req.query.search === "string" && req.query.search.trim() !== ""
    ? req.query.search.trim()
    : undefined;
}

// GET /api/v1/admin/overview
export async function getOverview(_req: Request, res: Response) {
  const overview = await getAdminOverview();
  res.status(200).json({ success: true, message: "Overview fetched", data: overview });
}

// GET /api/v1/admin/managers?search=
export async function getManagers(req: Request, res: Response) {
  const managers = await listUsersByRole("manager", searchQuery(req));
  res.status(200).json({ success: true, message: "Managers fetched", data: managers });
}

// GET /api/v1/admin/customers?search=
export async function getCustomers(req: Request, res: Response) {
  const customers = await listUsersByRole("customer", searchQuery(req));
  res.status(200).json({ success: true, message: "Customers fetched", data: customers });
}

// PATCH /api/v1/admin/users/:id/role  { role: "customer" | "manager" | "admin" }
export async function changeUserRole(req: Request, res: Response) {
  const updated = await updateUserRole(
    currentAdminId(req),
    String(req.params.id),
    (req.body ?? {}).role
  );

  res.status(200).json({ success: true, message: "User role updated", data: updated });
}
