"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useAgoraRoom } from "@/lib/useAgoraRoom";

const RoomContent = dynamic(() => Promise.resolve(RoomContentInner), {
  ssr: false,
  loading: () => (
    <div className="min-h-dvh flex items-center justify-center" style={{ background: "#0d0d0f" }}>
      <div className="text-center space-y-3">
        <div className="w-12 h-12 rounded-full mx-auto animate-spin border-2"
          style={{ borderColor: "#2a2a30", borderTopColor: "#e8a338" }} />
        <p className="text-sm" style={{ color: "#9898a8" }}>Connecting to couch…</p>
      </div>
    </div>
  ),
});

export default function RoomPage() { return <RoomContent />; }

const MAX_PARTICIPANTS = 10;

function RoomContentInner() {
  const params = useParams();
  const router = useRouter();
  const roomId = typeof params.roomId === "string" ? params.roomId : params.roomId?.[0] ?? "";
  const appId  = process.env.NEXT_PUBLIC_AGORA_APP_ID ?? "";

  const { joined, isMuted, isSharing, screenStream, participants, error,
          toggleMic, startScreenShare, stopScreenShare, leave } = useAgoraRoom(roomId, appId);

  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const stageRef       = useRef<HTMLDivElement>(null);
  const remoteStageRef = useRef<HTMLDivElement>(null);

  const [copied,       setCopied]       = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Wire local screen stream → <video>
  useEffect(() => {
    if (screenVideoRef.current && screenStream) {
      screenVideoRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

  // Track fullscreen changes (Escape key, etc.)
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // Remote screen share: play Agora track into the stage div
  const remoteSharer = participants.find((p) => !p.isLocal && p.isSharingScreen);

  useEffect(() => {
    const el    = remoteStageRef.current;
    const track = remoteSharer?.videoTrack;
    if (!el || !track) return;
    track.play(el);
    return () => track.stop();
  }, [remoteSharer?.videoTrack]);

  const toggleFullscreen = useCallback(async () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      await stageRef.current.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  }, []);

  const copyLink = useCallback(() => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, []);

  const handleLeave = useCallback(async () => {
    await leave();
    router.push("/");
  }, [leave, router]);

  const sidebarParticipants = participants;
  const hasScreen = isSharing || !!remoteSharer;

  // ── Guards ────────────────────────────────────────────────────────────────
  if (!appId) return (
    <Guard color="#2a2a30">
      <div className="text-4xl">⚠️</div>
      <h2 style={{ fontFamily: "'Playfair Display', serif", color: "#e8a338" }}
        className="text-xl font-semibold">Agora App ID missing</h2>
      <p className="text-sm" style={{ color: "#9898a8" }}>
        Add <Chip>NEXT_PUBLIC_AGORA_APP_ID=your_id</Chip> to <Chip>.env.local</Chip>
      </p>
      <BackBtn onClick={() => router.push("/")}>← Back home</BackBtn>
    </Guard>
  );

  if (error) return (
    <Guard color="#e85555">
      <div className="text-4xl">🔌</div>
      <h2 style={{ fontFamily: "'Playfair Display', serif", color: "#e85555" }}
        className="text-xl font-semibold">Connection error</h2>
      <p className="text-sm" style={{ color: "#9898a8" }}>{error}</p>
      <BackBtn onClick={() => router.push("/")}>← Back home</BackBtn>
    </Guard>
  );

  // ── Main UI ───────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-dvh overflow-hidden" style={{ background: "#0d0d0f" }}>

      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-2 flex-shrink-0"
        style={{ background: "#141417", borderBottom: "1px solid #2a2a30", height: "52px" }}>
        <div className="flex items-center gap-2">
          <CouchLogo />
          <span className="text-sm font-semibold hidden sm:block"
            style={{ fontFamily: "'Playfair Display', serif", color: "#e8a338" }}>
            The Big Couch
          </span>
          <span className="hidden sm:flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
            style={{ background: "#1a1a1e", color: "#9898a8", border: "1px solid #2a2a30" }}>
            <span className="w-1.5 h-1.5 rounded-full"
              style={{ background: joined ? "#4ade80" : "#9898a8" }} />
            {roomId}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={copyLink}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 active:scale-95"
            style={{ background: "#1a1a1e", border: "1px solid #2a2a30", color: copied ? "#4ade80" : "#9898a8" }}>
            {copied ? "✓ Copied!" : <><CopyIcon /> Invite</>}
          </button>
          <button onClick={handleLeave}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 active:scale-95"
            style={{ background: "#3a1212", color: "#e85555", border: "1px solid #5a1a1a" }}>
            Leave
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">

        {/* Stage + controls */}
        <main className="flex-1 flex flex-col overflow-hidden">

          {/* ── Main stage — fullscreen target ───────────────────────── */}
          <div ref={stageRef}
            className="flex-1 relative flex items-center justify-center overflow-hidden"
            style={{ background: "#000" }}>

            {/* LOCAL host: <video> pointing at local MediaStream */}
            {isSharing && screenStream && (
              <video ref={screenVideoRef} autoPlay muted playsInline
                className="w-full h-full object-contain" />
            )}

            {/* REMOTE guest: Agora track plays into this div, fills stage */}
            {!isSharing && remoteSharer && (
              <div ref={remoteStageRef} className="absolute inset-0 w-full h-full" />
            )}

            {/* Empty state */}
            {!hasScreen && (
              <div className="text-center space-y-4 px-8">
                <div className="text-7xl"
                  style={{ filter: "drop-shadow(0 0 32px oklch(0.6 0.12 65 / 0.3))" }}>
                  🎬
                </div>
                <h2 className="text-2xl font-semibold"
                  style={{ fontFamily: "'Playfair Display', serif", color: "#e8e8f0" }}>
                  The screen is empty
                </h2>
                <p className="text-sm max-w-sm mx-auto" style={{ color: "#9898a8" }}>
                  The host can click{" "}
                  <strong style={{ color: "#e8a338" }}>Share Screen</strong> to start the
                  movie. Tab audio will be mixed with their mic at full volume.
                </p>
              </div>
            )}

            {/* Fullscreen pill — always visible when screen is active */}
            {hasScreen && (
              <button onClick={toggleFullscreen}
                className="absolute bottom-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 active:scale-95"
                style={{
                  background: "oklch(0 0 0 / 0.65)",
                  backdropFilter: "blur(8px)",
                  border: "1px solid oklch(1 0 0 / 0.15)",
                  color: "#e8e8f0",
                  zIndex: 10,
                }}>
                {isFullscreen
                  ? <><CollapseIcon /> Exit Fullscreen</>
                  : <><ExpandIcon />   Fullscreen</>}
              </button>
            )}
          </div>

          {/* Mobile participant strip */}
          <div className="lg:hidden flex-shrink-0 flex gap-2 overflow-x-auto px-3 py-2"
            style={{ background: "#141417", borderTop: "1px solid #2a2a30", scrollbarWidth: "none" }}>
            {sidebarParticipants.slice(0, MAX_PARTICIPANTS).map((p) => (
              <div key={p.uid} className="flex-shrink-0" style={{ width: "120px" }}>
                <VideoTileLocal participant={p} />
              </div>
            ))}
          </div>

          {/* Controls bar */}
          <div className="flex-shrink-0 flex items-center justify-center gap-3 py-3 px-4"
            style={{ background: "#141417", borderTop: "1px solid #2a2a30" }}>

            <ControlButton onClick={toggleMic} active={!isMuted}
              activeColor="#4ade80" inactiveColor="#e85555"
              label={isMuted ? "Unmute mic" : "Mute mic"}>
              {isMuted ? <MicOffIcon /> : <MicOnIcon />}
            </ControlButton>

            <button onClick={isSharing ? stopScreenShare : startScreenShare}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 active:scale-95"
              style={{
                background: isSharing ? "oklch(0.55 0.15 145 / 0.15)" : "#1a1a1e",
                border:     isSharing ? "1px solid #4ade80" : "1px solid #2a2a30",
                color:      isSharing ? "#4ade80" : "#e8a338",
                boxShadow:  isSharing ? "0 0 16px oklch(0.55 0.15 145 / 0.2)" : "none",
              }}>
              <ScreenIcon />
              {isSharing ? "Stop Sharing" : "Share Screen"}
            </button>

            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs"
              style={{ background: "#1a1a1e", border: "1px solid #2a2a30", color: "#9898a8" }}>
              <PeopleIcon />
              {participants.length}/{MAX_PARTICIPANTS}
            </div>
          </div>
        </main>

        {/* Desktop sidebar */}
        <aside className="hidden lg:flex flex-col flex-shrink-0 overflow-hidden"
          style={{ width: "240px", background: "#141417", borderLeft: "1px solid #2a2a30" }}>
          <div className="flex-shrink-0 px-4 py-3 text-xs font-semibold uppercase tracking-widest"
            style={{ color: "#9898a8", borderBottom: "1px solid #2a2a30" }}>
            Participants · {participants.length}
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {sidebarParticipants.slice(0, MAX_PARTICIPANTS).map((p) => (
              <VideoTileLocal key={p.uid} participant={p} />
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

// ── VideoTileLocal ────────────────────────────────────────────────────────────

function VideoTileLocal({ participant }: { participant: import("@/lib/useAgoraRoom").Participant }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !participant.videoTrack) return;
    participant.videoTrack.play(el);
    return () => { participant.videoTrack?.stop(); };
  }, [participant.videoTrack]);

  const initials = typeof participant.uid === "number"
    ? `U${participant.uid}`
    : String(participant.uid).slice(0, 2).toUpperCase();

  return (
    <div className="relative overflow-hidden rounded-lg video-tile-enter"
      style={{ background: "#1a1a1e", border: "1px solid #2a2a30", aspectRatio: "16/9" }}>
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      {!participant.videoTrack && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ background: "#2a2a30", color: "#e8a338" }}>
            {initials}
          </div>
        </div>
      )}
      <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-xs"
        style={{ background: "oklch(0 0 0 / 0.65)", color: "#e8e8f0" }}>
        {participant.isLocal ? "You" : "Guest"}
      </div>
      {participant.isSharingScreen && (
        <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-xs font-bold"
          style={{ background: "#e8a338", color: "#0d0d0f" }}>
          LIVE
        </div>
      )}
    </div>
  );
}

// ── Small helpers ─────────────────────────────────────────────────────────────

function Guard({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <div className="min-h-dvh flex items-center justify-center p-8" style={{ background: "#0d0d0f" }}>
      <div className="max-w-md w-full p-8 rounded-2xl text-center space-y-4"
        style={{ background: "#141417", border: `1px solid ${color}` }}>
        {children}
      </div>
    </div>
  );
}

function BackBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="px-6 py-2.5 rounded-xl text-sm font-medium"
      style={{ background: "#1a1a1e", border: "1px solid #2a2a30", color: "#e8e8f0" }}>
      {children}
    </button>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <code className="px-1.5 py-0.5 rounded text-xs"
      style={{ background: "#1a1a1e", color: "#e8a338" }}>
      {children}
    </code>
  );
}

function ControlButton({ onClick, active, activeColor, inactiveColor, label, children }:
  { onClick: () => void; active: boolean; activeColor: string; inactiveColor: string; label: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label}
      className="w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-150 active:scale-90"
      style={{
        background: active ? `${activeColor}18` : `${inactiveColor}18`,
        border: `1px solid ${active ? activeColor : inactiveColor}55`,
        color: active ? activeColor : inactiveColor,
      }}>
      {children}
    </button>
  );
}

// ── SVG Icons ─────────────────────────────────────────────────────────────────

const CouchLogo = () => (
  <svg width="24" height="24" viewBox="0 0 48 48" fill="none" aria-label="The Big Couch">
    <rect x="6"  y="26" width="36" height="12" rx="4" fill="#e8a338" />
    <rect x="2"  y="22" width="8"  height="16" rx="3" fill="#c87d1e" />
    <rect x="38" y="22" width="8"  height="16" rx="3" fill="#c87d1e" />
    <rect x="10" y="18" width="28" height="10" rx="3" fill="#d4922c" />
  </svg>
);

const CopyIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="9" y="9" width="13" height="13" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const ExpandIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
  </svg>
);

const CollapseIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
  </svg>
);

const MicOnIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <line x1="12" y1="19" x2="12" y2="23" />
    <line x1="8"  y1="23" x2="16" y2="23" />
  </svg>
);

const MicOffIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="1" y1="1" x2="23" y2="23" />
    <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
    <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
    <line x1="12" y1="19" x2="12" y2="23" />
    <line x1="8"  y1="23" x2="16" y2="23" />
  </svg>
);

const ScreenIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="2" y="3" width="20" height="14" rx="2" />
    <path d="M8 21h8M12 17v4" />
  </svg>
);

const PeopleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);