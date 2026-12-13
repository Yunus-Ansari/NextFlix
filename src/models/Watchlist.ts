import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IWatchlist extends Document {
  userId: mongoose.Types.ObjectId;
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate?: string;
  voteAverage?: number;
  addedAt: Date;
}

const WatchlistSchema = new Schema<IWatchlist>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tmdbId: {
      type: Number,
      required: true,
    },
    mediaType: {
      type: String,
      enum: ["movie", "tv"],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    posterPath: {
      type: String,
      default: null,
    },
    backdropPath: {
      type: String,
      default: null,
    },
    releaseDate: {
      type: String,
      default: undefined,
    },
    voteAverage: {
      type: Number,
      default: undefined,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

WatchlistSchema.index(
  { userId: 1, tmdbId: 1, mediaType: 1 },
  { unique: true }
);
WatchlistSchema.index({ userId: 1, addedAt: -1 });

export const Watchlist: Model<IWatchlist> =
  mongoose.models.Watchlist ||
  mongoose.model<IWatchlist>("Watchlist", WatchlistSchema);
