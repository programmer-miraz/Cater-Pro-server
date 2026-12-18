import { ObjectId } from "mongodb";

import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";

export type Category = {
  name: string;
  description?: string;
  image?: string;
  createdAt: Date;
  updatedAt: Date;
};

const categories = () => getDb().collection<Category>("categories");
const packages = () => getDb().collection("packages");

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validateName(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw ApiError.badRequest("Category name is required");
  }
  const name = value.trim();
  if (name.length > 80) throw ApiError.badRequest("Category name must be at most 80 characters");
  return name;
}

function optionalText(value: unknown, field: string, maxLength: number): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw ApiError.badRequest(`${field} must be text`);
  const text = value.trim();
  if (text.length > maxLength) {
    throw ApiError.badRequest(`${field} must be at most ${maxLength} characters`);
  }
  return text || undefined;
}

// Duplicate name check - case-insensitive (Biryani == biryani)।
async function ensureUniqueName(name: string, excludeId?: ObjectId) {
  const existing = await categories().findOne({
    name: { $regex: `^${escapeRegex(name)}$`, $options: "i" },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });

  if (existing) throw ApiError.badRequest("A category with this name already exists");
}

export async function listCategoriesWithCounts() {
  const items = await categories().find().sort({ name: 1 }).toArray();

  // Prottek category-te koto package ache।
  const counts = await packages()
    .aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$category", count: { $sum: 1 } } },
    ])
    .toArray();

  const countMap = new Map(counts.map((row) => [String(row._id), row.count]));

  return items.map((category) => ({
    id: String(category._id),
    name: category.name,
    description: category.description ?? null,
    image: category.image ?? null,
    packageCount: countMap.get(category.name) ?? 0,
    createdAt: category.createdAt,
  }));
}

export async function createCategory(input: {
  name?: unknown;
  description?: unknown;
  image?: unknown;
}) {
  const name = validateName(input.name);
  const description = optionalText(input.description, "Description", 500);
  const image = optionalText(input.image, "Image", 500);

  await ensureUniqueName(name);

  const now = new Date();
  const result = await categories().insertOne({ name, description, image, createdAt: now, updatedAt: now });

  return { id: String(result.insertedId), name, description: description ?? null, image: image ?? null };
}

export async function updateCategory(
  categoryId: string,
  input: { name?: unknown; description?: unknown; image?: unknown }
) {
  if (!ObjectId.isValid(categoryId)) throw ApiError.badRequest("Invalid category id");

  const existing = await categories().findOne({ _id: new ObjectId(categoryId) });
  if (!existing) throw ApiError.notFound("Category not found");

  const set: Partial<Category> = { updatedAt: new Date() };

  if (input.name !== undefined) {
    const name = validateName(input.name);
    if (name !== existing.name) {
      await ensureUniqueName(name, existing._id);
      set.name = name;

      // Rename korle package-gulote purono nam theke jay na - sob update kori।
      await packages().updateMany({ category: existing.name }, { $set: { category: name } });
    }
  }

  if (input.description !== undefined) set.description = optionalText(input.description, "Description", 500);
  if (input.image !== undefined) set.image = optionalText(input.image, "Image", 500);

  await categories().updateOne({ _id: existing._id }, { $set: set });

  return { id: categoryId, ...set };
}

export async function deleteCategory(categoryId: string) {
  if (!ObjectId.isValid(categoryId)) throw ApiError.badRequest("Invalid category id");

  const existing = await categories().findOne({ _id: new ObjectId(categoryId) });
  if (!existing) throw ApiError.notFound("Category not found");

  // Package ei category use korle delete hobe na - broken reference rakhi na।
  const usedBy = await packages().countDocuments({ category: existing.name });
  if (usedBy > 0) {
    throw ApiError.badRequest(
      `Cannot delete: ${usedBy} package(s) still use this category. Reassign them first.`
    );
  }

  await categories().deleteOne({ _id: existing._id });
  return { deleted: true };
}
