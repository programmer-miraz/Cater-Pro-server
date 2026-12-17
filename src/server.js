import { createApp } from "./app.js";
import { config } from "./config/index.js";
import { connectDB, disconnectDB } from "./db/mongo.js";

const app = createApp();
let server;

async function start() {
  try {
    await connectDB();
    console.log("[db] MongoDB connected");
  } catch (error) {
    console.warn(`[db] MongoDB connection failed: ${error.message}`);
    console.warn("[db] Server will start anyway; health endpoint will report 'disconnected'.");
  }

  server = app.listen(config.port, () => {
    console.log(`[server] ${config.env} mode -> http://localhost:${config.port}`);
    console.log(`[server] API base -> http://localhost:${config.port}${config.apiPrefix}`);
  });
}

async function shutdown(signal) {
  console.log(`[server] ${signal} received, shutting down...`);
  if (server) await new Promise((resolve) => server.close(resolve));
  await disconnectDB();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start();
