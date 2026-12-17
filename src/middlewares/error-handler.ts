import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";

// Express 5 error middleware: 4 ta argument thakte-i hobe.
// Aikhane shudhu unexpected error handle kori.
export function errorHandler(
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const body: { success: boolean; message: string; stack?: string } = {
    success: false,
    message: "Internal server error",
  };

  // Production-e stack show kori na — security.
  if (config.env === "development" && error.stack) {
    body.stack = error.stack;
  }

  console.error(error);
  res.status(500).json(body);
}
