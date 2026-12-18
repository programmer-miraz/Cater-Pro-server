import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";
import { ApiError } from "../utils/api-error.js";

// Express 5 error middleware: 4 ta argument thakte-i hobe.
export function errorHandler(
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isApiError = error instanceof ApiError;
  const statusCode = isApiError ? error.statusCode : 500;
  const message = isApiError ? error.message : "Internal server error";

  const body: { success: boolean; message: string; details?: unknown; stack?: string } = {
    success: false,
    message,
  };

  if (isApiError && error.details !== undefined) body.details = error.details;

  // Production-e stack show kori na — security.
  if (!isApiError && config.env === "development" && error.stack) {
    body.stack = error.stack;
  }

  if (!isApiError) console.error(error);
  res.status(statusCode).json(body);
}
