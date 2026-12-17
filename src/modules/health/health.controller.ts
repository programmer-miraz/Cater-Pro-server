import type { Request, Response } from "express";
import { isConnected } from "../../db/mongo.js";

export function getHealth(_req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    message: "OK",
    data: {
      status: "ok",
      mongo: isConnected() ? "connected" : "disconnected",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  });
}
