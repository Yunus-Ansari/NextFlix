"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Film,
  History,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Palette,
  Save,
  Settings,
  ShieldCheck,
  Tv,
  User,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Navbar } from "@/components/Navbar";
import { triggerNavigationLoader } from "@/components/NavigationProgress";
import { SignedOutCard } from "@/components/SignedOutCard";
import { THEME_OPTIONS, useTheme } from "@/components/ThemeProvider";
import type { HistoryEntry } from "@/app/history/page";

type ProfileSection = "overview" | "settings" | "security";

const AVATAR_SWATCHES = ["#f43f5e", "#3b82f6", "#10b981", "#8b5cf6", "#f59e0b"];

const PROFILE_TABS: Array<{
  id: ProfileSection;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: "overview",
    label: "Overview",
    description: "Watch stats & recent titles",
    icon: LayoutDashboard,
  },
  {
    id: "settings",
    label: "Profile Settings",
    description: "Name, avatar & theme",
    icon: Settings,
  },
  {
    id: "security",
    label: "Password",
    description: "Change password & sign out",
    icon: ShieldCheck,
  },
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading, setUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  const [activeSection, setActiveSection] = useState<ProfileSection>("overview");

  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftAvatarColor, setDraftAvatarColor] = useState<string | null>(null);
  const name = draftName ?? user?.name ?? "";
  const avatarColor = draftAvatarColor ?? user?.avatarColor ?? "#f43f5e";

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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
      setProfileMsg("Profile settings saved.");
    } catch {
      setProfileError("Network error while saving profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordError(null);

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);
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
      setConfirmPassword("");
      setPasswordMsg("Password updated successfully.");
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
    <div className="min-h-screen">
      <Navbar />

      {authLoading ? (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
          Loading profile...
        </div>
      ) : !user ? (
        <SignedOutCard
          icon="profile"
          title="Your Personal NextFlix Profile"
          description="Sign in or create an account to customize your avatar, view your movie & series stats, and keep your watch history synced."
        />
      ) : (
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          {/* Top Profile Identity Banner */}
          <section className="nf-glass mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[28px] p-6">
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
              className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-400 transition hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </section>

          {/* Split Layout: Section Navigation + Active Section Content */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[240px_1fr]">
            {/* Section Navigation */}
            <aside className="nf-glass h-fit rounded-[24px] p-2.5">
              <nav
                aria-label="Profile sections"
                className="grid grid-cols-3 gap-1.5 md:grid-cols-1"
              >
                {PROFILE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeSection === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveSection(tab.id)}
                      className={`flex min-h-[46px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2.5 text-center transition md:flex-row md:justify-start md:gap-3 md:px-3.5 md:py-3 md:text-left ${
                        isActive
                          ? "bg-[var(--accent)] text-white shadow-[0_6px_18px_-6px_var(--accent-glow)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-bold sm:text-sm">
                          {tab.label}
                        </span>
                        <span
                          className={`hidden truncate text-[11px] md:block ${
                            isActive ? "text-white/80" : "text-[var(--text-muted)]"
                          }`}
                        >
                          {tab.description}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Active Section Panel */}
            <div className="space-y-6">
              {activeSection === "overview" && (
                <>
                  {/* Quick Stats */}
                  <section className="grid grid-cols-3 gap-3 sm:gap-4">
                    <div className="nf-glass rounded-3xl p-4 text-center">
                      <History className="mx-auto h-5 w-5 text-[var(--accent)]" />
                      <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                        {historyItems.length}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Total Watched
                      </p>
                    </div>
                    <div className="nf-glass rounded-3xl p-4 text-center">
                      <Film className="mx-auto h-5 w-5 text-[var(--accent)]" />
                      <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                        {movieCount}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">Movies</p>
                    </div>
                    <div className="nf-glass rounded-3xl p-4 text-center">
                      <Tv className="mx-auto h-5 w-5 text-[var(--accent)]" />
                      <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
                        {tvCount}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        TV Series
                      </p>
                    </div>
                  </section>

                  {/* Recent Watch History */}
                  <section className="nf-glass rounded-[28px] p-6">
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
                              className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-4 py-3 transition hover:border-[var(--accent)]"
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
                </>
              )}

              {activeSection === "settings" && (
                <section className="nf-glass space-y-6 rounded-[28px] p-6 sm:p-7">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                      <User className="h-5 w-5 text-[var(--accent)]" />
                      Profile Settings
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Update your display name, avatar badge, and app theme
                    </p>
                  </div>

                  <form onSubmit={handleSaveProfile} className="space-y-5">
                    {profileError && (
                      <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-400">
                        {profileError}
                      </p>
                    )}
                    {profileMsg && (
                      <p className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-400">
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
                        className="min-h-[48px] w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Avatar Color
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        {AVATAR_SWATCHES.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() => setDraftAvatarColor(swatch)}
                            aria-label={`Select color ${swatch}`}
                            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 transition hover:scale-105"
                            style={{
                              backgroundColor: swatch,
                              borderColor:
                                avatarColor === swatch
                                  ? "#ffffff"
                                  : "transparent",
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
                      className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:w-auto"
                    >
                      {savingProfile ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Save Changes
                    </button>
                  </form>

                  {/* Theme Preference inside Settings */}
                  <div className="border-t border-[var(--border-subtle)] pt-6">
                    <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <Palette className="h-4 w-4 text-[var(--accent)]" />
                      App Theme
                    </p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {THEME_OPTIONS.map((option) => {
                        const isSelected = theme === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setTheme(option.id)}
                            className={`flex min-h-[54px] cursor-pointer flex-col justify-between rounded-2xl border p-3 text-left transition ${
                              isSelected
                                ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 hover:border-[var(--accent)]/50"
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span
                                className="h-4 w-4 rounded-full border border-white/25"
                                style={{ backgroundColor: option.swatch }}
                              />
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                              )}
                            </div>
                            <span className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                              {option.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              )}

              {activeSection === "security" && (
                <section className="nf-glass space-y-6 rounded-[28px] p-6 sm:p-7">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                      <KeyRound className="h-5 w-5 text-[var(--accent)]" />
                      Password & Security
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Change your password to keep your account secure
                    </p>
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-4">
                    {passwordError && (
                      <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-400">
                        {passwordError}
                      </p>
                    )}
                    {passwordMsg && (
                      <p className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-400">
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
                        className="min-h-[48px] w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                          className="min-h-[48px] w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Confirm New Password
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repeat new password"
                          className="min-h-[48px] w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-soft)]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_24px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:w-auto"
                    >
                      {savingPassword ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      Update Password
                    </button>
                  </form>
                </section>
              )}
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
