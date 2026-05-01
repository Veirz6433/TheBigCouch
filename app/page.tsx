"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { customAlphabet } from "nanoid";

// Generates 10-char alphanumeric room IDs like "aB3xY9kRmP"
const nanoid = customAlphabet(
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789",
  10
);

export default function HomePage() {
  const router = useRouter();
  const [joinId, setJoinId] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = () => {
    setCreating(true);
    const id = nanoid();
    router.push(`/room/${id}`);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinId.trim()) return;
    router.push(`/room/${joinId.trim()}`);
  };

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-4 relative overflow-hidden">
      {/* Ambient background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 40% at 50% 60%, oklch(0.45 0.12 65 / 0.08) 0%, transparent 70%)",
        }}
      />

      {/* Logo mark */}
      <div className="mb-6 flex items-center gap-3">
        <svg
          aria-label="The Big Couch logo"
          width="48"
          height="48"
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Couch silhouette */}
          <rect x="6" y="26" width="36" height="12" rx="4" fill="#e8a338" />
          <rect x="2" y="22" width="8" height="16" rx="3" fill="#c87d1e" />
          <rect x="38" y="22" width="8" height="16" rx="3" fill="#c87d1e" />
          <rect x="10" y="18" width="28" height="10" rx="3" fill="#d4922c" />
          <rect x="10" y="36" width="4" height="6" rx="1.5" fill="#a06010" />
          <rect x="34" y="36" width="4" height="6" rx="1.5" fill="#a06010" />
          {/* Screen glow above */}
          <rect x="16" y="4" width="16" height="10" rx="2" fill="#1a1a1e" stroke="#2a2a30" strokeWidth="1" />
          <rect x="18" y="6" width="12" height="6" rx="1" fill="#e8a33820" />
          <line x1="24" y1="14" x2="24" y2="18" stroke="#2a2a30" strokeWidth="1.5" />
        </svg>
        <div>
          <h1
            className="text-3xl font-bold tracking-tight"
            style={{ fontFamily: "'Playfair Display', serif", color: "#e8a338" }}
          >
            The Big Couch
          </h1>
          <p className="text-sm text-couch-muted" style={{ fontFamily: "'Inter', sans-serif" }}>
            Watch together. Hear everything.
          </p>
        </div>
      </div>

      {/* Main card */}
      <div
        className="w-full max-w-md rounded-2xl border p-8 space-y-6"
        style={{
          background: "#141417",
          borderColor: "#2a2a30",
          boxShadow: "0 24px 64px oklch(0 0 0 / 0.5)",
        }}
      >
        <div className="space-y-1 text-center">
          <h2
            className="text-xl font-semibold"
            style={{ fontFamily: "'Playfair Display', serif", color: "#e8e8f0" }}
          >
            Settle in
          </h2>
          <p className="text-sm text-couch-muted">
            Host a couch and invite friends, or join one that's already running.
          </p>
        </div>

        {/* Create */}
        <button
          onClick={handleCreate}
          disabled={creating}
          className="w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
          style={{
            background: creating
              ? "#a06010"
              : "linear-gradient(135deg, #e8a338 0%, #c87d1e 100%)",
            color: "#0d0d0f",
            boxShadow: creating ? "none" : "0 0 24px oklch(0.6 0.12 65 / 0.3)",
          }}
        >
          {creating ? "Preparing your couch…" : "🛋️  Create a Couch"}
        </button>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-px" style={{ background: "#2a2a30" }} />
          <span className="text-xs text-couch-muted uppercase tracking-widest">or join</span>
          <div className="flex-1 h-px" style={{ background: "#2a2a30" }} />
        </div>

        {/* Join */}
        <form onSubmit={handleJoin} className="flex gap-2">
          <input
            type="text"
            value={joinId}
            onChange={(e) => setJoinId(e.target.value)}
            placeholder="Paste a Couch ID…"
            className="flex-1 px-4 py-2.5 rounded-xl text-sm outline-none transition-all duration-150"
            style={{
              background: "#0d0d0f",
              border: "1px solid #2a2a30",
              color: "#e8e8f0",
            }}
            onFocus={(e) =>
              (e.currentTarget.style.borderColor = "#e8a338")
            }
            onBlur={(e) =>
              (e.currentTarget.style.borderColor = "#2a2a30")
            }
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 active:scale-[0.97]"
            style={{
              background: "#1a1a1e",
              border: "1px solid #2a2a30",
              color: "#e8a338",
            }}
          >
            Join →
          </button>
        </form>
      </div>

      {/* Footer note */}
      <p className="mt-8 text-xs text-center max-w-xs" style={{ color: "#9898a8" }}>
        Audio is mixed at full volume using the Web Audio API — no ducking, no
        compression. Chrome 94+ required for Tab Capture.
      </p>
    </main>
  );
}
