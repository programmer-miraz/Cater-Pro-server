import type { Request, Response } from "express";

import { ApiError } from "../../utils/api-error.js";
import { createRateLimiter } from "../../utils/rate-limit.js";
import { chatWithAssistant, type AssistantHistoryItem } from "./assistant.service.js";

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_ITEMS = 10;
const MAX_HISTORY_ITEM_LENGTH = 1000;

// Chat ekta costly API call - tai 1 minute-e 10 request-er limit।
const checkRateLimit = createRateLimiter({ windowMs: 60 * 1000, max: 10 });

// History ke safe shape-e ani - malformed item chupchap bad pore।
function parseHistory(value: unknown): AssistantHistoryItem[] {
  if (!Array.isArray(value)) return [];

  return value
    .slice(-MAX_HISTORY_ITEMS)
    .flatMap((raw): AssistantHistoryItem[] => {
      if (!raw || typeof raw !== "object") return [];
      const item = raw as Record<string, unknown>;

      const role = item.role === "assistant" ? "assistant" : item.role === "user" ? "user" : null;
      const content = typeof item.content === "string" ? item.content.trim() : "";

      if (!role || !content) return [];
      return [{ role, content: content.slice(0, MAX_HISTORY_ITEM_LENGTH) }];
    });
}

// POST /api/v1/assistant/chat  { message, history? }
export async function chat(req: Request, res: Response) {
  const { message, history } = req.body ?? {};

  if (typeof message !== "string" || message.trim() === "") {
    throw ApiError.badRequest("message is required");
  }

  const trimmed = message.trim();
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw ApiError.badRequest(`message must be at most ${MAX_MESSAGE_LENGTH} characters`);
  }

  checkRateLimit(req.ip ?? "unknown");

  const reply = await chatWithAssistant(trimmed, parseHistory(history));

  res.status(200).json({
    success: true,
    message: "Assistant reply",
    data: { reply },
  });
}
