import type { Request, Response } from "express";

import {
  createCategory,
  deleteCategory,
  listCategoriesWithCounts,
  updateCategory,
} from "./admin-categories.service.js";

// GET /api/v1/admin/categories
export async function getCategories(_req: Request, res: Response) {
  const items = await listCategoriesWithCounts();
  res.status(200).json({ success: true, message: "Categories fetched", data: items });
}

// POST /api/v1/admin/categories  { name, description?, image? }
export async function createCategoryHandler(req: Request, res: Response) {
  const created = await createCategory(req.body ?? {});
  res.status(201).json({ success: true, message: "Category created", data: created });
}

// PATCH /api/v1/admin/categories/:id  { name?, description?, image? }
export async function updateCategoryHandler(req: Request, res: Response) {
  const updated = await updateCategory(String(req.params.id), req.body ?? {});
  res.status(200).json({ success: true, message: "Category updated", data: updated });
}

// DELETE /api/v1/admin/categories/:id
export async function deleteCategoryHandler(req: Request, res: Response) {
  const result = await deleteCategory(String(req.params.id));
  res.status(200).json({ success: true, message: "Category deleted", data: result });
}
