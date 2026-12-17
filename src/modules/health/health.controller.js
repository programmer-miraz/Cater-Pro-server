import { isConnected } from "../../db/mongo.js";
import { sendSuccess } from "../../utils/response.js";

export function getHealth(req, res) {
  return sendSuccess(res, {
    data: {
      status: "ok",
      mongo: isConnected() ? "connected" : "disconnected",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  });
}
