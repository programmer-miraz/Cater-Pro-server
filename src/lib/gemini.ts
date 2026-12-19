import { GoogleGenAI } from "@google/genai";

import { config } from "../config.js";

// Ekta-i client banai ar bar bar reuse kori (MongoClient-er moto)।
let client: GoogleGenAI | undefined;

// API key charao backend start hobe - key lage shudhu Gemini use korar somoy।
// Tai missing key hole ei function call korle clear error ashe।
export function getGeminiClient(): GoogleGenAI {
  if (!config.gemini.apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add it to your .env file to use Gemini features."
    );
  }

  if (!client) {
    client = new GoogleGenAI({ apiKey: config.gemini.apiKey });
  }

  return client;
}

// Kon model use korbo - .env theke (GEMINI_MODEL)।
export function getGeminiModel(): string {
  return config.gemini.model;
}
