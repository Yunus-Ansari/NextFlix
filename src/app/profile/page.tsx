"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Film,
  History,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Save,
  Tv,
  User,
  UserPlus,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/components/AuthProvider";
import { triggerNavigationLoader } from "@/components/NavigationProgress";
import type { HistoryEntry } from "@/app/history/page";

const AVATAR_SWATCHES = ["#f43f5e", "#0ea5e9", "#10b981", "#8b5cf6", "#f59e0b"];

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading, setUser, logout } = useAuth();

  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftAvatarColor, setDraftAvatarColor] = useState<string | null>(null);
  const name = draftName ?? user?.name ?? "";
  const avatarColor = draftAvatarColor ?? user?.avatarColor ?? "#f43f5e";

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [historyItems, setHistoryItems] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/history", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.items) setHistoryItems(data.items);
      })
      .catch(() => {});
  }, [user]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, avatarColor }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileError(data.error || "Failed to update profile.");
        return;
      }
      setUser(data.user);
      setProfileMsg("Profile updated!");
    } catch {
      setProfileError("Network error while saving profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPassword(true);
    setPasswordMsg(null);
    setPasswordError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data.error || "Failed to change password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setPasswordMsg("Password changed successfully!");
    } catch {
      setPasswordError("Network error while changing password.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSignOut() {
    await logout();
    triggerNavigationLoader();
    router.push("/");
    router.refresh();
  }

  const movieCount = historyItems.filter((i) => i.mediaType === "movie").length;
  const tvCount = historyItems.filter((i) => i.mediaType === "tv").length;

  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        {authLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-sm text-[var(--text-muted)]">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--accent)]" />
            Loading profile...
          </div>
        ) : !user ? (
          <div className="mx-auto max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
            <User className="mx-auto h-10 w-10 text-[var(--accent)]" />
            <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
              Sign in to view your Profile
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Access your watch stats, profile settings, and saved watch history.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/login"
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[var(--accent-hover)]"
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </Link>
              <Link
                href="/signup"
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
              >
                <UserPlus className="h-4 w-4" />
                Sign Up
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Profile Banner */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="flex items-center gap-4">
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-2xl font-extrabold text-white shadow-lg"
                  style={{ backgroundColor: avatarColor }}
                >
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">
                    {user.name}
                  </h1>
                  <p className="text-sm text-[var(--text-muted)]">{user.email}</p>
                  {user.createdAt && (
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      Member since {new Date(user.createdAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-400 transition hover:bg-rose-500/20"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </section>

            {/* Quick Stats */}
            <section className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-center">
                <History className="mx-auto h-5 w-5 text-[var(--accent)]" />
                <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                  {historyItems.length}
                </p>
                <p className="text-xs text-[var(--text-muted)]">Total Watched</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-center">
                <Film className="mx-auto h-5 w-5 text-[var(--accent)]" />
                <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                  {movieCount}
                </p>
                <p className="text-xs text-[var(--text-muted)]">Movies</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-center">
                <Tv className="mx-auto h-5 w-5 text-[var(--accent)]" />
                <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                  {tvCount}
                </p>
                <p className="text-xs text-[var(--text-muted)]">TV Series</p>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Edit Profile Card */}
              <form
                onSubmit={handleSaveProfile}
                className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
              >
                <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                  <User className="h-5 w-5 text-[var(--accent)]" />
                  Edit Profile
                </h2>

                {profileError && (
                  <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                    {profileError}
                  </p>
                )}
                {profileMsg && (
                  <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
                    {profileMsg}
                  </p>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={50}
                    value={name}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Avatar Color
                  </label>
                  <div className="flex items-center gap-3">
                    {AVATAR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => setDraftAvatarColor(swatch)}
                        aria-label={`Select color ${swatch}`}
                        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 transition"
                        style={{
                          backgroundColor: swatch,
                          borderColor:
                            avatarColor === swatch ? "#ffffff" : "transparent",
                        }}
                      >
                        {avatarColor === swatch && (
                          <Check className="h-4 w-4 text-white" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
                >
                  {savingProfile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Profile
                </button>
              </form>

              {/* Change Password Card */}
              <form
                onSubmit={handleChangePassword}
                className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
              >
                <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                  <KeyRound className="h-5 w-5 text-[var(--accent)]" />
                  Change Password
                </h2>

                {passwordError && (
                  <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                    {passwordError}
                  </p>
                )}
                {passwordMsg && (
                  <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
                    {passwordMsg}
                  </p>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)] transition hover:border-[var(--accent)] disabled:opacity-60"
                >
                  {savingPassword ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  Update Password
                </button>
              </form>
            </div>

            {/* Recent Watch History Shortcut */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Recent Watch History
                </h2>
                <Link
                  href="/history"
                  className="text-sm font-semibold text-[var(--accent)] hover:underline"
                >
                  View All →
                </Link>
              </div>

              {historyItems.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--text-muted)]">
                  You haven&apos;t watched any movies or series yet.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {historyItems.slice(0, 4).map((item) => {
                    const href =
                      item.mediaType === "tv"
                        ? `/tv/${item.tmdbId}?s=${item.season || 1}&e=${
                            item.episode || 1
                          }`
                        : `/movie/${item.tmdbId}`;
                    return (
                      <Link
                        key={item.id}
                        href={href}
                        className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-4 py-3 transition hover:border-[var(--accent)]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {item.title}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {item.mediaType === "tv"
                              ? `Season ${item.season || 1} · Episode ${
                                  item.episode || 1
                                }`
                              : "Movie"}
                          </p>
                        </div>
                        <span className="ml-3 shrink-0 text-xs font-semibold text-[var(--accent)]">
                          Resume
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
