import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { Watchlist } from "@/models/Watchlist";

/**
 * GET /api/watchlist
 * Returns the signed-in user's saved Watchlist (My List) newest first.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ items: [] });
    }

    await connectToDatabase();
    const items = await Watchlist.find({ userId: user.id })
      .sort({ addedAt: -1 })
      .limit(100)
      .lean();

    return NextResponse.json({
      items: items.map((item) => ({
        id: String(item._id),
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        title: item.title,
        posterPath: item.posterPath,
        backdropPath: item.backdropPath,
        releaseDate: item.releaseDate,
        voteAverage: item.voteAverage,
        addedAt: item.addedAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/watchlist error:", error);
    return NextResponse.json(
      { error: "Failed to load watchlist." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/watchlist
 * Toggles a movie or TV series in the user's Watchlist.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const tmdbId = Number(body.tmdbId);
    const mediaType = body.mediaType === "tv" ? "tv" : "movie";
    const title = String(body.title || "").trim();

    if (!Number.isInteger(tmdbId) || tmdbId <= 0 || !title) {
      return NextResponse.json(
        { error: "Invalid watchlist payload." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const existing = await Watchlist.findOne({
      userId: user.id,
      tmdbId,
      mediaType,
    }).lean();

    if (existing) {
      await Watchlist.deleteOne({ _id: existing._id, userId: user.id });
      return NextResponse.json({ saved: false });
    }

    await Watchlist.create({
      userId: user.id,
      tmdbId,
      mediaType,
      title,
      posterPath: body.posterPath ?? null,
      backdropPath: body.backdropPath ?? null,
      releaseDate: body.releaseDate || undefined,
      voteAverage:
        typeof body.voteAverage === "number" ? body.voteAverage : undefined,
      addedAt: new Date(),
    });

    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("POST /api/watchlist error:", error);
    return NextResponse.json(
      { error: "Failed to update watchlist." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/watchlist?id=... OR ?clear=all
 */
export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const id = searchParams.get("id");
    const clear = searchParams.get("clear");

    await connectToDatabase();

    if (clear === "all") {
      await Watchlist.deleteMany({ userId: user.id });
      return NextResponse.json({ ok: true });
    }

    if (!id) {
      return NextResponse.json({ error: "Missing entry id." }, { status: 400 });
    }

    await Watchlist.deleteOne({ _id: id, userId: user.id });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/watchlist error:", error);
    return NextResponse.json(
      { error: "Failed to delete watchlist entry." },
      { status: 500 }
    );
  }
}
