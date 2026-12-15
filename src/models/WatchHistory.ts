import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IWatchHistory extends Document {
  userId: mongoose.Types.ObjectId;
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  progressSeconds?: number;
  durationSeconds?: number;
  isCompleted?: boolean;
  watchedAt: Date;
}

const WatchHistorySchema = new Schema<IWatchHistory>(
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
    season: {
      type: Number,
      default: undefined,
    },
    episode: {
      type: Number,
      default: undefined,
    },
    episodeTitle: {
      type: String,
      default: undefined,
    },
    progressSeconds: {
      type: Number,
      default: undefined,
    },
    durationSeconds: {
      type: Number,
      default: undefined,
    },
    isCompleted: {
      type: Boolean,
      default: undefined,
    },
    watchedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// One up-to-date resume/history entry per user + movie/series
WatchHistorySchema.index(
  { userId: 1, tmdbId: 1, mediaType: 1 },
  { unique: true }
);

// Fast lookup for the user's most recently watched title
WatchHistorySchema.index({ userId: 1, watchedAt: -1 });

// In dev/HMR, re-register if an older cached model is missing newly added progress fields
const existingModel = mongoose.models.WatchHistory as
  | Model<IWatchHistory>
  | undefined;
if (
  existingModel &&
  (!existingModel.schema.path("progressSeconds") ||
    !existingModel.schema.path("durationSeconds") ||
    !existingModel.schema.path("isCompleted"))
) {
  delete mongoose.models.WatchHistory;
}

export const WatchHistory: Model<IWatchHistory> =
  mongoose.models.WatchHistory ||
  mongoose.model<IWatchHistory>("WatchHistory", WatchHistorySchema);
