import { NextRequest, NextResponse } from "next/server";
import { getMediaTrailerKey } from "@/lib/tmdb";
import type { MediaType } from "@/types/tmdb";

/**
 * Lightweight endpoint to lazy-load a single YouTube trailer key on desktop hero dwell.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const typeParam = searchParams.get("type");
  const idParam = searchParams.get("id");

  if ((typeParam !== "movie" && typeParam !== "tv") || !idParam) {
    return NextResponse.json({ key: null }, { status: 400 });
  }

  if (!/^\d+$/.test(idParam)) {
    return NextResponse.json({ key: null }, { status: 400 });
  }

  try {
    const key = await getMediaTrailerKey(typeParam as MediaType, idParam);
    return NextResponse.json(
      { key },
      {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch {
    return NextResponse.json({ key: null }, { status: 200 });
  }
}
