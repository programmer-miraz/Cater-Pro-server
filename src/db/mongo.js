import { MongoClient } from "mongodb";
import { config } from "../config/index.js";

let client = null;
let db = null;
let connecting = null;
let connected = false;

export async function connectDB() {
  if (db) return db;
  if (connecting) return connecting;

  const instance = new MongoClient(config.mongo.uri, {
    serverSelectionTimeoutMS: config.mongo.serverSelectionTimeoutMS,
  });

  connecting = (async () => {
    await instance.connect();
    client = instance;
    db = instance.db(config.mongo.dbName);
    connected = true;
    return db;
  })();

  try {
    return await connecting;
  } catch (error) {
    connecting = null;
    throw error;
  }
}

export async function disconnectDB() {
  if (client) await client.close();
  client = null;
  db = null;
  connecting = null;
  connected = false;
}

export function getDb() {
  if (!db) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }
  return db;
}

export function isConnected() {
  return connected;
}
