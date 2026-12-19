import "dotenv/config";

// Environment values co ek jaygay pore. Sab kichu .env theke ase.
function toInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const config = Object.freeze({
  env: process.env.NODE_ENV ?? "development",
  port: toInt(process.env.PORT, 5000),
  apiPrefix: "/api/v1",
  mongo: {
    uri: process.env.MONGO_DB_URI ?? "mongodb://127.0.0.1:27017",
    dbName: process.env.DB_NAME ?? "cate-pro",
    serverSelectionTimeoutMS: toInt(process.env.MONGO_SELECTION_TIMEOUT_MS, 5000),
  },
  cors: {
    origin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  },
  // Better Auth server - JWT verify korar jonno JWKS ekhane theke ashe.
  betterAuthUrl: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  // Frontend URL - Stripe success/cancel redirect ei base theke banai.
  clientUrl:
    process.env.CLIENT_URL ?? process.env.CORS_ORIGIN ?? "http://localhost:3000",
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY ?? "",
    // Stripe BDT support kore na - tai default USD. Chaile .env-e STRIPE_CURRENCY set koro.
    currency: process.env.STRIPE_CURRENCY ?? "usd",
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY ?? "",
    model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  },
});
