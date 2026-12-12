import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isMongoConfigured } from "@/lib/mongodb";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({
    user,
    mongoConfigured: isMongoConfigured(),
  });
}
