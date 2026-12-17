import { config } from "../config/index.js";
import { ApiError } from "../utils/api-error.js";

// Express 5 error middleware: 4 ta argument thakte-i hobe.
export function errorHandler(error, req, res, next) {
  const isApiError = error instanceof ApiError;
  const statusCode = isApiError ? error.statusCode : 500;
  const message = isApiError ? error.message : "Internal server error";

  const body = { success: false, message };
  if (isApiError && error.details) body.details = error.details;
  if (!isApiError && config.env === "development") body.stack = error.stack;
  if (!isApiError) console.error(error);

  res.status(statusCode).json(body);
}
