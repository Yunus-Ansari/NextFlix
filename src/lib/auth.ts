// Server-only session & JWT auth helpers.
// Uses HTTP-only cookies signed with HS256 via `jose`.

import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { connectToDatabase, isMongoConfigured } from "@/lib/mongodb";
import { User } from "@/models/User";

export const SESSION_COOKIE_NAME = "nextflix_session";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  createdAt: string;
}

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is missing in .env.local");
  }
  return new TextEncoder().encode(secret);
}

export async function signAuthToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecretKey());
}

export async function verifyAuthToken(
  token: string
): Promise<{ sub: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (typeof payload.sub !== "string") return null;
    return { sub: payload.sub };
  } catch {
    return null;
  }
}

export async function setAuthCookie(token: string, request?: NextRequest) {
  const cookieStore = await cookies();
  const forwardedProto = request?.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" || request?.nextUrl.protocol === "https:";

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isHttps,
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export async function clearAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Reads the current session cookie and returns the authenticated user,
 * or null if not logged in or if MongoDB Atlas is not yet configured.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    if (!isMongoConfigured()) return null;

    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifyAuthToken(token);
    if (!payload) return null;

    await connectToDatabase();
    const user = await User.findById(payload.sub)
      .select("name email avatarColor createdAt")
      .lean();

    if (!user) return null;

    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      avatarColor: user.avatarColor || "#f43f5e",
      createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : "",
    };
  } catch (error) {
    console.error("getCurrentUser error:", error);
    return null;
  }
}
