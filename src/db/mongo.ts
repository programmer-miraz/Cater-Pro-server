import { MongoClient, type Db } from "mongodb";
import { config } from "../config.js";

// Ekta-i client. Bar bar naya client bananor dorkar nei.
let client: MongoClient | undefined;
let db: Db | undefined;
let connecting: Promise<Db> | undefined;
let connected = false;

export async function connectDB(): Promise<Db> {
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
    connecting = undefined;
    throw error;
  }
}

export async function disconnectDB(): Promise<void> {
  if (client) await client.close();

  client = undefined;
  db = undefined;
  connecting = undefined;
  connected = false;
}

// Porer module-gulo database use korle ei function-ta call korbe.
export function getDb(): Db {
  if (!db) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }
  return db;
}

export function isConnected(): boolean {
  return connected;
}
