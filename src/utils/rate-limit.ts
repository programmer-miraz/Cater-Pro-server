import { ApiError } from "./api-error.js";

// Simple in-memory rate limiter (server restart-e reset hoy)।
// key = IP address, window = koto somoy, max = koto request.
export function createRateLimiter({ windowMs, max }: { windowMs: number; max: number }) {
  const hits = new Map<string, number[]>();

  return function check(key: string): void {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

    if (recent.length >= max) {
      throw new ApiError(429, "Too many requests. Please try again later.");
    }

    recent.push(now);
    hits.set(key, recent);
  };
}
