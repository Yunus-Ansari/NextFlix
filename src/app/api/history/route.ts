import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { WatchHistory } from "@/models/WatchHistory";

/**
 * GET /api/history
 * Returns the logged-in user's watch history sorted most recent first.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();
    const items = await WatchHistory.find({ userId: user.id })
      .sort({ watchedAt: -1 })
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
        season: item.season,
        episode: item.episode,
        episodeTitle: item.episodeTitle,
        progressSeconds: item.progressSeconds,
        durationSeconds: item.durationSeconds,
        isCompleted: Boolean(item.isCompleted),
        watchedAt: item.watchedAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/history error:", error);
    return NextResponse.json(
      { error: "Failed to load watch history." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/history
 * Records or updates the user's latest watched movie or TV episode.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      // Guests are allowed to watch without errors; only logged-in users save history
      return NextResponse.json({ recorded: false });
    }

    const body = await request.json();
    const tmdbId = Number(body.tmdbId);
    const mediaType = body.mediaType === "tv" ? "tv" : "movie";
    const title = String(body.title || "").trim();

    if (!Number.isInteger(tmdbId) || tmdbId <= 0 || !title) {
      return NextResponse.json(
        { error: "Invalid watch history payload." },
        { status: 400 }
      );
    }

    const updateDoc: Record<string, unknown> = {
      title,
      posterPath: body.posterPath ?? null,
      backdropPath: body.backdropPath ?? null,
      watchedAt: new Date(),
    };

    if (mediaType === "tv") {
      updateDoc.season = Number(body.season) || 1;
      updateDoc.episode = Number(body.episode) || 1;
      if (body.episodeTitle) {
        updateDoc.episodeTitle = String(body.episodeTitle);
      }
    }

    const rawProgress = body.progressSeconds;
    const rawDuration = body.durationSeconds;
    const hasProgress =
      typeof rawProgress === "number" &&
      Number.isFinite(rawProgress) &&
      rawProgress >= 0;
    const hasDuration =
      typeof rawDuration === "number" &&
      Number.isFinite(rawDuration) &&
      rawDuration > 0;

    if (hasProgress) {
      const clampedDuration = hasDuration ? Math.round(rawDuration) : undefined;
      const clampedProgress =
        clampedDuration !== undefined
          ? Math.min(Math.round(rawProgress), clampedDuration)
          : Math.round(rawProgress);
      updateDoc.progressSeconds = clampedProgress;
      if (clampedDuration !== undefined) {
        updateDoc.durationSeconds = clampedDuration;
        if (mediaType === "movie") {
          updateDoc.isCompleted = clampedProgress / clampedDuration >= 0.92;
        } else if (clampedProgress / clampedDuration < 0.92) {
          updateDoc.isCompleted = false;
        }
      }
    }

    await connectToDatabase();

    // If user switches to a different TV episode without explicit progress, reset old episode's timestamp
    let unsetDoc: Record<string, 1> | undefined;
    if (mediaType === "tv" && !hasProgress) {
      const existing = await WatchHistory.findOne({
        userId: user.id,
        tmdbId,
        mediaType,
      })
        .select("season episode")
        .lean();
      if (
        existing &&
        (existing.season !== updateDoc.season ||
          existing.episode !== updateDoc.episode)
      ) {
        unsetDoc = { progressSeconds: 1, durationSeconds: 1, isCompleted: 1 };
      }
    }

    await WatchHistory.findOneAndUpdate(
      { userId: user.id, tmdbId, mediaType },
      unsetDoc ? { $set: updateDoc, $unset: unsetDoc } : { $set: updateDoc },
      { upsert: true, returnDocument: "after" }
    );

    return NextResponse.json({ recorded: true });
  } catch (error) {
    console.error("POST /api/history error:", error);
    return NextResponse.json(
      { error: "Failed to save watch history." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/history?id=... OR ?clear=all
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
      await WatchHistory.deleteMany({ userId: user.id });
      return NextResponse.json({ ok: true });
    }

    if (id) {
      await WatchHistory.deleteOne({ _id: id, userId: user.id });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { error: "Provide id or clear=all." },
      { status: 400 }
    );
  } catch (error) {
    console.error("DELETE /api/history error:", error);
    return NextResponse.json(
      { error: "Failed to delete watch history." },
      { status: 500 }
    );
  }
}
