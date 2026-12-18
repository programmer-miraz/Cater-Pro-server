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

export async function listPackages(params: ListPackagesParams) {
  const filter: Filter<CateringPackage> = { visible: { $ne: false } };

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
  });

  if (!found) throw ApiError.notFound("Package not found");
  return found;
}

export async function listCategories(): Promise<string[]> {
  const values = await packages().distinct("category");
  return values.filter((value): value is string => typeof value === "string").sort();
}
