import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { ObjectId } from "mongodb";

import { config } from "../config.js";
import { getDb } from "../db/mongo.js";
import { ApiError } from "../utils/api-error.js";

// JWT verify howar por ei info request-e attach kori.
export type AuthUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

// Better Auth-er JWKS endpoint theke public key niye token verify korbe.
const jwks = createRemoteJWKSet(
  new URL(`${config.betterAuthUrl}/api/auth/jwks`)
);

type StoredUser = {
  _id?: unknown;
  id?: string;
  name?: string;
  email?: string;
  image?: string | null;
  role?: string;
  disabled?: boolean;
};

// Token-er sub (user id) diye MongoDB theke asol user ber kori.
// Role kokhono token/frontend theke trust kori na - database-ei authority.
async function findUserById(userId: string): Promise<StoredUser | null> {
  const users = getDb().collection<StoredUser>("user");

  const byObjectId = ObjectId.isValid(userId)
    ? await users.findOne({ _id: new ObjectId(userId) })
    : null;
  if (byObjectId) return byObjectId;

  return users.findOne({ id: userId });
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw ApiError.unauthorized("Missing bearer token");
    }

    const token = header.slice("Bearer ".length).trim();
    const { payload } = await jwtVerify(token, jwks);

    const userId = typeof payload.sub === "string" ? payload.sub : "";
    if (!userId) throw ApiError.unauthorized("Invalid token");

    const user = await findUserById(userId);
    if (!user) throw ApiError.unauthorized("User not found");

    // Admin deactivate kora account kokhono API use korte parbe na।
    if (user.disabled) {
      throw ApiError.forbidden("Your account has been disabled. Please contact support.");
    }

    req.authUser = {
      id: userId,
      name: user.name ?? "",
      email: user.email ?? "",
      image: user.image ?? null,
      role: (user.role ?? "customer").toLowerCase(),
    };

    next();
  } catch (error) {
    if (error instanceof ApiError) return next(error);
    // Signature bhul / expired / malformed - sob khetre 401.
    next(ApiError.unauthorized("Invalid or expired token"));
  }
}

// Role check: shudhu allowed role guloi dhukte parbe.
export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) return next(ApiError.unauthorized());
    if (!roles.includes(req.authUser.role)) {
      return next(ApiError.forbidden("You do not have permission to access this resource"));
    }
    next();
  };
}
