import type { IncomingMessage, ServerResponse } from "node:http";

import app from "../src/app.js";
import { connectDB } from "../src/db/mongo.js";

// Vercel serverless entry:
// - cold start-e ekbar MongoDB connect hoy (warm instance-e cache thake)
// - tarpor Express app request handle kore
// - app.listen ekhane cholbe na
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await connectDB();
  (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
