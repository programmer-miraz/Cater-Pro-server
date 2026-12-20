
import dns from 'node:dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import type { Server } from "node:http";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { connectDB, disconnectDB } from "./db/mongo.js";

const app = createApp();
let server: Server | undefined;

async function start(): Promise<void> {
  try {
    await connectDB();
    console.log("[db] MongoDB connected");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.warn(`[db] MongoDB connection failed: ${message}`);
    console.warn("[db] Server will start anyway; health endpoint will report 'disconnected'.");
  }

  server = app.listen(config.port, () => {
    console.log(`[server] ${config.env} mode -> http://localhost:${config.port}`);
    console.log(`[server] API base -> http://localhost:${config.port}${config.apiPrefix}`);
  });
}

async function shutdown(signal: string): Promise<void> {
  console.log(`[server] ${signal} received, shutting down...`);

  if (server) {
    const activeServer = server;
    await new Promise<void>((resolve) => activeServer.close(() => resolve()));
  }

  await disconnectDB();
  process.exit(0);
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

void start();
