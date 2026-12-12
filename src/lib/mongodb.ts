// MongoDB Atlas connection helper using Mongoose.
// Caches the connection globally and uses short timeouts suited for Vercel serverless functions.

import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? {
  conn: null,
  promise: null,
};
global.mongooseCache = cached;

export function isMongoConfigured(): boolean {
  const uri = process.env.MONGODB_URI?.trim();
  return Boolean(
    uri && (uri.startsWith("mongodb://") || uri.startsWith("mongodb+srv://"))
  );
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    throw new Error(
      "MONGODB_URI is not set. Add your MongoDB Atlas connection string in .env (or Vercel Environment Variables)."
    );
  }

  // Re-establish connection if a warm serverless instance lost its socket
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (mongoose.connection.readyState !== 1) {
    cached.conn = null;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
        socketTimeoutMS: 10000,
        maxPoolSize: 5,
      })
      .catch((error) => {
        cached.promise = null;
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

/**
 * Formats MongoDB / config errors into fast, actionable HTTP responses.
 */
export function getDatabaseErrorMessage(
  error: unknown,
  fallbackMessage: string
): { message: string; status: number } {
  const err = error as { name?: string; message?: string };
  const name = err?.name || "";
  const msg = err?.message || "";

  if (msg.includes("JWT_SECRET")) {
    return {
      message:
        "JWT_SECRET is not configured on the server. Add JWT_SECRET in your environment variables.",
      status: 503,
    };
  }

  if (
    name === "MongooseServerSelectionError" ||
    name === "MongoNetworkTimeoutError" ||
    msg.includes("Server selection timed out") ||
    msg.includes("Could not connect to any servers")
  ) {
    return {
      message:
        "Could not reach MongoDB Atlas. Check Atlas Network Access (allow 0.0.0.0/0 for Vercel) and MONGODB_URI.",
      status: 503,
    };
  }

  return { message: fallbackMessage, status: 500 };
}
