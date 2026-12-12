import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import {
  connectToDatabase,
  getDatabaseErrorMessage,
  isMongoConfigured,
} from "@/lib/mongodb";
import { setAuthCookie, signAuthToken } from "@/lib/auth";
import { User } from "@/models/User";

export async function POST(request: NextRequest) {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json(
        {
          error:
            "MongoDB Atlas is not configured yet. Add MONGODB_URI to .env or Vercel Environment Variables.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await User.findOne({ email })
      .select("name email passwordHash avatarColor createdAt")
      .lean();

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const token = await signAuthToken(String(user._id));
    await setAuthCookie(token, request);

    return NextResponse.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : "",
      },
    });
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    const { message, status } = getDatabaseErrorMessage(
      error,
      "Unable to sign in. Please try again."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
