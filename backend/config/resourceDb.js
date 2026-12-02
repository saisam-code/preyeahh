import mongoose from "mongoose";
import logger from "../utils/logger.js";

export const resourceConnection = mongoose.createConnection();

resourceConnection.on("error", (error) => {
  logger.warn(`[resource-db] Connection error: ${error.message}`);
});
resourceConnection.on("disconnected", () => {
  logger.warn("[resource-db] Resources DB disconnected.");
});
resourceConnection.on("reconnected", () => {
  logger.info("[resource-db] Resources DB reconnected.");
});

export async function connectResourceDB() {
  const uri = process.env.RESOURCE_MONGO_URI || process.env.MONGO_URI;
  const resourceDbName = process.env.RESOURCE_DB_NAME || "preyeah_resources";

  if (!uri) {
    logger.warn(
      "[resource-db] RESOURCE_MONGO_URI and MONGO_URI are not set; Resources DB will remain unavailable."
    );
    return false;
  }

  try {
    await resourceConnection.openUri(uri, {
      dbName: resourceDbName,
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: Number(process.env.RESOURCE_DB_MAX_POOL_SIZE) || 10,
      autoIndex: process.env.NODE_ENV !== "production",
    });
    logger.info(
      `[resource-db] Resources DB connected: ${resourceConnection.host}/${resourceConnection.name}`
    );
    return true;
  } catch (error) {
    logger.warn(
      `[resource-db] Resources DB unavailable; catalog endpoints should fail safely: ${error.message}`
    );
    return false;
  }
}

export function getResourceDBStatus() {
  const readyState = resourceConnection.readyState;
  return {
    status: readyState === 1 ? "up" : "down",
    readyState,
    name: process.env.RESOURCE_DB_NAME || "preyeah_resources",
  };
}

export async function closeAllConnections() {
  await Promise.allSettled([
    mongoose.connection.readyState === 0
      ? Promise.resolve()
      : mongoose.connection.close(),
    resourceConnection.readyState === 0
      ? Promise.resolve()
      : resourceConnection.close(),
  ]);
  logger.info("[db] Closed user and resources database connections.");
}
