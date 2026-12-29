// Shared TypeScript interfaces for TMDB responses.
// Keeping these in a separate file lets both Server and Client Components import types safely.

export type MediaType = "movie" | "tv";

export interface Genre {
  id: number;
  name: string;
}

export interface MediaItem {
  id: number;
  media_type?: MediaType | "person";
  title?: string; // Present on movies
  name?: string; // Present on TV shows
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string; // Present on movies
  first_air_date?: string; // Present on TV shows
  vote_average: number;
  vote_count: number;
  genre_ids?: number[];
  original_language?: string;
  popularity: number;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
}

export interface VideoItem {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
}

export interface SeasonSummary {
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  season_number: number;
  episode_count: number;
  air_date: string | null;
}

export interface Episode {
  id: number;
  name: string;
  overview: string;
  still_path: string | null;
  episode_number: number;
  season_number: number;
  runtime: number | null;
  air_date: string | null;
  vote_average: number;
}

export interface MovieDetails {
  id: number;
  title: string;
  tagline: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  runtime: number | null;
  vote_average: number;
  vote_count: number;
  original_language?: string;
  spoken_languages?: Array<{
    english_name: string;
    iso_639_1: string;
    name: string;
  }>;
  genres: Genre[];
  status: string;
  credits?: {
    cast: CastMember[];
  };
  videos?: {
    results: VideoItem[];
  };
  recommendations?: {
    results: MediaItem[];
  };
  release_dates?: {
    results: Array<{
      iso_3166_1: string;
      release_dates: Array<{
        release_date: string;
        type: number;
      }>;
    }>;
  };
}

export interface TvDetails {
  id: number;
  name: string;
  tagline: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date: string;
  last_air_date: string;
  number_of_seasons: number;
  number_of_episodes: number;
  episode_run_time: number[];
  vote_average: number;
  vote_count: number;
  original_language?: string;
  spoken_languages?: Array<{
    english_name: string;
    iso_639_1: string;
    name: string;
  }>;
  genres: Genre[];
  seasons: SeasonSummary[];
  status: string;
  last_episode_to_air?: {
    air_date?: string;
    season_number?: number;
    episode_number?: number;
  } | null;
  next_episode_to_air?: {
    air_date?: string;
  } | null;
  credits?: {
    cast: CastMember[];
  };
  videos?: {
    results: VideoItem[];
  };
  recommendations?: {
    results: MediaItem[];
  };
  release_dates?: {
    results: Array<{
      iso_3166_1: string;
      release_dates: Array<{
        release_date: string;
        type: number;
      }>;
    }>;
  };
}

export interface SeasonDetails {
  id: number;
  name: string;
  overview: string;
  season_number: number;
  episodes: Episode[];
}

export interface PagedResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export type CuratedCollectionId =
  | "devs-choice"
  | "marvel"
  | "dc"
  | "walking-dead"
  | "star-wars"
  | "anime";

export interface CuratedCollectionData {
  id: CuratedCollectionId;
  title: string;
  subtitle: string;
  badge?: string;
  highlighted?: boolean;
  items: MediaItem[];
}
