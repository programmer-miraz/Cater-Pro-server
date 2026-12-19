import { ObjectId, type Filter, type Sort } from "mongodb";

import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";

export type MenuItem = {
  name: string;
  description?: string;
  category?: string;
  image?: string;
};

export type CateringPackage = {
  name: string;
  description: string;
  category: string;
  image?: string;
  pricePerPerson: number;
  minGuests: number;
  menuItems: MenuItem[];
  additionalInfo?: string;
  managerId?: ObjectId;
  businessName?: string;
  visible: boolean;
  // Admin approval workflow. Purono package-e field na thakle approved dhora hoy।
  approvalStatus?: "pending" | "approved" | "rejected";
  createdAt: Date;
  updatedAt: Date;
};

export type ListPackagesParams = {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  page: number;
  limit: number;
};

const packages = () => getDb().collection<CateringPackage>("packages");

// Search text-ke regex-e nile . ( ) [ ] erokom character error dito - tai escape kori.
function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Public-e shudhu visible + admin-approved package dekhabe।
// Purono package-e approvalStatus na thakle tader approved dhori।
const approvedOrLegacy = {
  $or: [
    { approvalStatus: "approved" as const },
    { approvalStatus: { $exists: false } },
  ],
};

export async function listPackages(params: ListPackagesParams) {
  const filter: Filter<CateringPackage> = { visible: { $ne: false }, ...approvedOrLegacy };

  if (params.search) {
    filter.name = { $regex: escapeRegex(params.search), $options: "i" };
  }
  if (params.category) {
    filter.category = params.category;
  }
  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    filter.pricePerPerson = {
      ...(params.minPrice !== undefined ? { $gte: params.minPrice } : {}),
      ...(params.maxPrice !== undefined ? { $lte: params.maxPrice } : {}),
    };
  }

  const sortOptions: Record<string, Sort> = {
    price_asc: { pricePerPerson: 1 },
    price_desc: { pricePerPerson: -1 },
    newest: { createdAt: -1 },
  };
  const sort = sortOptions[params.sort ?? "newest"] ?? sortOptions.newest;

  const total = await packages().countDocuments(filter);
  const items = await packages()
    .find(filter)
    .sort(sort)
    .skip((params.page - 1) * params.limit)
    .limit(params.limit)
    .toArray();

  return {
    items,
    meta: {
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export async function getPackageById(id: string) {
  if (!ObjectId.isValid(id)) {
    throw ApiError.badRequest("Invalid package id");
  }

  const found = await packages().findOne({
    _id: new ObjectId(id),
    visible: { $ne: false },
    ...approvedOrLegacy,
  });

  if (!found) throw ApiError.notFound("Package not found");
  return found;
}

export async function listCategories(): Promise<string[]> {
  // Dui jaygay theke: package-e thaka purono category + admin-er created categories।
  const [packageValues, categoryDocs] = await Promise.all([
    packages().distinct("category"),
    getDb()
      .collection<{ name?: string }>("categories")
      .find()
      .project({ name: 1 })
      .toArray(),
  ]);

  const names = new Set<string>();
  for (const value of packageValues) {
    if (typeof value === "string" && value) names.add(value);
  }
  for (const doc of categoryDocs) {
    if (doc.name) names.add(doc.name);
  }

  return [...names].sort();
}

// ================= Manager package management =================

export type PackageInput = {
  name?: unknown;
  description?: unknown;
  category?: unknown;
  image?: unknown;
  pricePerPerson?: unknown;
  minGuests?: unknown;
  menuItems?: unknown;
  additionalInfo?: unknown;
};

type ValidatedPackage = {
  name?: string;
  description?: string;
  category?: string;
  image?: string;
  pricePerPerson?: number;
  minGuests?: number;
  menuItems?: MenuItem[];
  additionalInfo?: string;
};

function asText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw ApiError.badRequest(`${field} is required`);
  }
  const text = value.trim();
  if (text.length > maxLength) {
    throw ApiError.badRequest(`${field} must be at most ${maxLength} characters`);
  }
  return text;
}

function asOptionalText(value: unknown, field: string, maxLength: number): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw ApiError.badRequest(`${field} must be text`);
  const text = value.trim();
  if (text === "") return undefined;
  if (text.length > maxLength) {
    throw ApiError.badRequest(`${field} must be at most ${maxLength} characters`);
  }
  return text;
}

function asPositiveNumber(value: unknown, field: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw ApiError.badRequest(`${field} must be a positive number`);
  }
  return parsed;
}

function asPositiveInt(value: unknown, field: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw ApiError.badRequest(`${field} must be a positive whole number`);
  }
  return parsed;
}

function asMenuItems(value: unknown): MenuItem[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw ApiError.badRequest("At least one menu item is required");
  }

  return value.map((raw, index) => {
    if (!raw || typeof raw !== "object") {
      throw ApiError.badRequest(`Menu item ${index + 1} is invalid`);
    }
    const item = raw as Record<string, unknown>;
    return {
      name: asText(item.name, `Menu item ${index + 1} name`, 120),
      description: asOptionalText(item.description, `Menu item ${index + 1} description`, 300),
      category: asOptionalText(item.category, `Menu item ${index + 1} category`, 60),
      image: asOptionalText(item.image, `Menu item ${index + 1} image`, 500),
    };
  });
}

// Manager theke asha data validate kori - kono extra field database-e jay na.
// Admin package edit-o ei same validation use kore.
export function validatePackageInput(input: PackageInput, partial = false): ValidatedPackage {
  const data: ValidatedPackage = {};

  const has = (key: keyof PackageInput) => input[key] !== undefined;

  if (!partial || has("name")) data.name = asText(input.name, "Package name", 120);
  if (!partial || has("description")) data.description = asText(input.description, "Description", 2000);
  if (!partial || has("category")) data.category = asText(input.category, "Catering category", 100);
  if (!partial || has("pricePerPerson")) data.pricePerPerson = asPositiveNumber(input.pricePerPerson, "Price per person");
  if (!partial || has("minGuests")) data.minGuests = asPositiveInt(input.minGuests, "Minimum guest count");
  if (!partial || has("menuItems")) data.menuItems = asMenuItems(input.menuItems);
  if (!partial || has("image")) data.image = asOptionalText(input.image, "Package image", 500);
  if (!partial || has("additionalInfo")) data.additionalInfo = asOptionalText(input.additionalInfo, "Additional information", 1000);

  return data;
}

export async function createManagerPackage(managerId: string, input: PackageInput) {
  const data = validatePackageInput(input);
  const now = new Date();

  const doc: CateringPackage = {
    name: data.name as string,
    description: data.description as string,
    category: data.category as string,
    image: data.image,
    pricePerPerson: data.pricePerPerson as number,
    minGuests: data.minGuests as number,
    menuItems: data.menuItems as MenuItem[],
    additionalInfo: data.additionalInfo,
    // managerId shudhu verified token theke - frontend theke na.
    managerId: new ObjectId(managerId),
    visible: true,
    // Notun package admin approve korar age public-e dekhabe na।
    approvalStatus: "pending",
    createdAt: now,
    updatedAt: now,
  };

  const result = await packages().insertOne(doc);
  return { ...doc, _id: result.insertedId };
}

export async function listManagerPackages(managerId: string) {
  return packages()
    .find({ managerId: new ObjectId(managerId) })
    .sort({ createdAt: -1 })
    .toArray();
}

// Ownership check: onner package hole 404 - tader data chere dei na.
async function findOwnedPackage(managerId: string, packageId: string) {
  if (!ObjectId.isValid(packageId)) throw ApiError.badRequest("Invalid package id");

  const found = await packages().findOne({
    _id: new ObjectId(packageId),
    managerId: new ObjectId(managerId),
  });

  if (!found) throw ApiError.notFound("Package not found");
  return found;
}

export async function getManagerPackage(managerId: string, packageId: string) {
  return findOwnedPackage(managerId, packageId);
}

export async function updateManagerPackage(
  managerId: string,
  packageId: string,
  input: PackageInput
) {
  const existing = await findOwnedPackage(managerId, packageId);

  const data = validatePackageInput(input, true);
  if (Object.keys(data).length === 0) {
    throw ApiError.badRequest("No fields to update");
  }

  // Rejected package edit korle abar admin review-er jonno pending hoy।
  const approvalReset =
    existing.approvalStatus === "rejected" ? { approvalStatus: "pending" as const } : {};

  await packages().updateOne(
    { _id: new ObjectId(packageId), managerId: new ObjectId(managerId) },
    { $set: { ...data, ...approvalReset, updatedAt: new Date() } }
  );

  return getManagerPackage(managerId, packageId);
}

export async function deleteManagerPackage(managerId: string, packageId: string) {
  const found = await findOwnedPackage(managerId, packageId);

  // Booking history na nosto korte: booking thakle hard delete noy, hide kori.
  const bookingCount = await getDb()
    .collection("bookings")
    .countDocuments({ packageId: found._id });

  if (bookingCount > 0) {
    await packages().updateOne(
      { _id: found._id },
      { $set: { visible: false, updatedAt: new Date() } }
    );
    return { deleted: false, archived: true, bookingCount };
  }

  await packages().deleteOne({ _id: found._id });
  return { deleted: true, archived: false, bookingCount: 0 };
}
