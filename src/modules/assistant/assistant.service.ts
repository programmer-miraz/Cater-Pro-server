import { getDb } from "../../db/mongo.js";
import { getGeminiClient, getGeminiModel } from "../../lib/gemini.js";
import { ApiError } from "../../utils/api-error.js";
import type { CateringPackage } from "../packages/packages.service.js";

export type AssistantHistoryItem = { role: "user" | "assistant"; content: string };

// Ekbar-e beshi package context pathai na - prompt boro hobe na।
const MAX_PACKAGES = 20;

// Gemini-ke dewar jonno shudhu customer-relevant field।
type AssistantPackage = Pick<
  CateringPackage,
  "name" | "category" | "description" | "pricePerPerson" | "minGuests" | "menuItems" | "additionalInfo"
>;

// Customer-ra ja dekhte pare - same rule as public listing।
async function getAvailablePackages(): Promise<AssistantPackage[]> {
  return getDb()
    .collection<CateringPackage>("packages")
    .find({
      visible: { $ne: false },
      $or: [{ approvalStatus: "approved" }, { approvalStatus: { $exists: false } }],
    })
    // managerId/internal data pathai na।
    .project<AssistantPackage>({
      name: 1,
      category: 1,
      description: 1,
      pricePerPerson: 1,
      minGuests: 1,
      menuItems: 1,
      additionalInfo: 1,
    })
    .limit(MAX_PACKAGES)
    .toArray();
}

function describePackages(packages: AssistantPackage[]): string {
  if (packages.length === 0) {
    return "No catering packages are currently available in the database.";
  }

  return packages
    .map(
      (pkg, index) => `Package ${index + 1}: ${pkg.name}
- Category: ${pkg.category}
- Description: ${pkg.description}
- Price per person: ${pkg.pricePerPerson} BDT
- Minimum guests: ${pkg.minGuests}
- Menu items: ${
        (pkg.menuItems ?? [])
          .map((item) => `${item.name}${item.category ? ` (${item.category})` : ""}`)
          .join(", ") || "Not listed"
      }${pkg.additionalInfo ? `\n- Additional info: ${pkg.additionalInfo}` : ""}`
    )
    .join("\n\n");
}

const SYSTEM_INSTRUCTION = `You are CaterPro Assistant, the catering service assistant of CaterPro.

Rules:
- Answer package-related questions using ONLY the package information provided below.
- Never invent packages, prices, availability, menu items or policies. If something is not in the provided data, say clearly that you do not have that information.
- Prices are per person in BDT. A booking total is calculated on the server as price per person x guest count.
- Customers pay only AFTER the event is marked Completed - never suggest advance or partial payment.
- You cannot create, change or cancel bookings, and you must never claim a booking or payment has been completed.
- Keep answers friendly, short and easy to understand.
- For unrelated questions, answer briefly and politely, then guide the user back to CaterPro catering services.`;

// User-er message + history Gemini-te pathai, package data context hisebe dei।
export async function chatWithAssistant(
  message: string,
  history: AssistantHistoryItem[] = []
): Promise<string> {
  const packages = await getAvailablePackages();

  let ai;
  try {
    ai = getGeminiClient();
  } catch {
    // Key missing - backend tobu cholche, shudhu AI feature nei।
    throw new ApiError(503, "AI assistant is not configured yet.");
  }

  // History + notun message Gemini-r Content format-e।
  const contents: { role: "user" | "model"; parts: { text: string }[] }[] = [
    ...history.map((item) => ({
      role: item.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: item.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  try {
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents,
      config: {
        systemInstruction: `${SYSTEM_INSTRUCTION}\n\nAvailable CaterPro packages:\n\n${describePackages(packages)}`,
        temperature: 0.4,
        maxOutputTokens: 600,
      },
    });

    const reply = response.text?.trim();
    if (!reply) throw new Error("Empty Gemini response");

    return reply;
  } catch (error) {
    // Internal error log kori, user-ke generic message dei।
    console.error("[assistant] Gemini error:", error);
    throw new ApiError(502, "AI assistant is temporarily unavailable. Please try again.");
  }
}
