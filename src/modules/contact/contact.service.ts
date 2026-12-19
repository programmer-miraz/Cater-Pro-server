import { getDb } from "../../db/mongo.js";
import { ApiError } from "../../utils/api-error.js";

export type ContactMessage = {
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: Date;
};

const messages = () => getDb().collection<ContactMessage>("contactMessages");

// Simple in-memory rate limit (server restart-e reset hoy)।
// Ek IP theke 10 minute-e beshi 5 message pathano jabe na।
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const recentRequests = new Map<string, number[]>();

export function checkRateLimit(ip: string): void {
  const now = Date.now();
  const recent = (recentRequests.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);

  if (recent.length >= MAX_PER_WINDOW) {
    throw new ApiError(429, "Too many messages. Please try again later.");
  }

  recent.push(now);
  recentRequests.set(ip, recent);
}

function asText(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== "string" || value.trim().length < min) {
    throw ApiError.badRequest(`${field} must be at least ${min} characters`);
  }
  const text = value.trim();
  if (text.length > max) {
    throw ApiError.badRequest(`${field} must be at most ${max} characters`);
  }
  return text;
}

export async function createContactMessage(input: {
  name?: unknown;
  email?: unknown;
  subject?: unknown;
  message?: unknown;
}) {
  const name = asText(input.name, "Name", 2, 100);

  const email = asText(input.email, "Email", 5, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw ApiError.badRequest("Enter a valid email address");
  }

  const subject = asText(input.subject, "Subject", 3, 200);
  const message = asText(input.message, "Message", 10, 2000);

  const doc: ContactMessage = { name, email, subject, message, createdAt: new Date() };
  const result = await messages().insertOne(doc);

  // Message save howar por admin-ke email pathai (Resend)।
  await sendContactEmail(doc);

  return { id: String(result.insertedId) };
}

// User-er lekha HTML-e inject na hote escape kori।
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Email fail korleo contact request fail hobe na - message DB-te save hoye geche।
async function sendContactEmail(doc: ContactMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const receiver = process.env.CONTACT_RECEIVER_EMAIL;

  // Key configure na thakle chupchap skip।
  if (!apiKey || !receiver) return;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // Resend-er own test sender (verified domain charao kaj kore)।
        from: "CaterPro Contact <onboarding@resend.dev>",
        to: [receiver],
        reply_to: doc.email,
        subject: `[CaterPro Contact] ${doc.subject}`,
        html: `
          <h2>New contact message</h2>
          <p><strong>From:</strong> ${escapeHtml(doc.name)} &lt;${escapeHtml(doc.email)}&gt;</p>
          <p><strong>Subject:</strong> ${escapeHtml(doc.subject)}</p>
          <p style="white-space: pre-wrap">${escapeHtml(doc.message)}</p>
        `,
      }),
    });

    if (!response.ok) {
      console.warn(`[contact] Resend email failed: ${response.status}`);
      return;
    }

    const body = (await response.json().catch(() => null)) as { id?: string } | null;
    console.log(`[contact] Resend email sent: ${body?.id ?? "unknown id"}`);
  } catch (error) {
    // Network error holeo request process thakbe।
    console.warn("[contact] Resend email error:", error);
  }
}
