"use client";

import { useEffect, useRef } from "react";
import type { Participant } from "@/lib/useAgoraRoom";

interface VideoTileProps {
  participant: Participant;
  label?: string;
  className?: string;
}

export default function VideoTile({
  participant,
  label,
  className = "",
}: VideoTileProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !participant.videoTrack) return;
    participant.videoTrack.play(container);
    return () => {
      participant.videoTrack?.stop();
    };
  }, [participant.videoTrack]);

  const initials = typeof participant.uid === "number"
    ? `U${participant.uid}`
    : participant.uid.slice(0, 2).toUpperCase();

  return (
    <div
      className={`relative overflow-hidden rounded-xl video-tile-enter ${className}`}
      style={{
        background: "#1a1a1e",
        border: "1px solid #2a2a30",
        aspectRatio: "16/9",
      }}
    >
      {/* Video container */}
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full"
        style={{ background: "#0d0d0f" }}
      />

      {/* Avatar fallback when no video */}
      {!participant.videoTrack && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-semibold"
            style={{ background: "#2a2a30", color: "#e8a338" }}
          >
            {initials}
          </div>
        </div>
      )}

      {/* Name badge */}
      <div
        className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-xs font-medium"
        style={{
          background: "oklch(0 0 0 / 0.6)",
          backdropFilter: "blur(6px)",
          color: "#e8e8f0",
        }}
      >
        {label ?? (participant.isLocal ? "You" : `Guest ${participant.uid}`)}
      </div>

      {/* Screen share indicator */}
      {participant.isSharingScreen && (
        <div
          className="absolute top-2 right-2 px-2 py-0.5 rounded-md text-xs font-semibold flex items-center gap-1"
          style={{ background: "#e8a338", color: "#0d0d0f" }}
        >
          <span>●</span> Sharing
        </div>
      )}
    </div>
  );
}
