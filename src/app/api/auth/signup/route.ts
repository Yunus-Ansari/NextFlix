import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import {
  connectToDatabase,
  getDatabaseErrorMessage,
  isMongoConfigured,
} from "@/lib/mongodb";
import { setAuthCookie, signAuthToken } from "@/lib/auth";
import { User } from "@/models/User";

const AVATAR_COLORS = ["#f43f5e", "#3b82f6", "#10b981", "#8b5cf6", "#f59e0b"];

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
    const name = String(body.name || "").trim();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const password = String(body.password || "");

    if (name.length < 2 || name.length > 50) {
      return NextResponse.json(
        { error: "Name must be between 2 and 50 characters." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const existingUser = await User.findOne({ email }).select("_id").lean();
    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatarColor =
      AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const newUser = await User.create({
      name,
      email,
      passwordHash,
      avatarColor,
    });

    const token = await signAuthToken(String(newUser._id));
    await setAuthCookie(token, request);

    return NextResponse.json(
      {
        user: {
          id: String(newUser._id),
          name: newUser.name,
          email: newUser.email,
          avatarColor: newUser.avatarColor,
          createdAt: newUser.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/auth/signup error:", error);
    const { message, status } = getDatabaseErrorMessage(
      error,
      "Unable to create account. Please try again."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
