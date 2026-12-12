import { NextRequest, NextResponse } from "next/server";
import { getTvSeasonDetails } from "@/lib/tmdb";

/**
 * GET /api/tmdb/tv/[id]/season/[season]
 * Returns the episode list for a given TV show and season number.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string; season: string }> }
) {
  try {
    const { id, season } = await context.params;
    const data = await getTvSeasonDetails(id, season);
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in /api/tmdb/tv/[id]/season/[season]:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load season episodes",
      },
      { status: 500 }
    );
  }
}
