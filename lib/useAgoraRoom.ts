"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { MixerHandle } from "./audioMixer";

type IAgoraRTCClient       = import("agora-rtc-sdk-ng").IAgoraRTCClient;
type IMicrophoneAudioTrack = import("agora-rtc-sdk-ng").IMicrophoneAudioTrack;
type ILocalVideoTrack      = import("agora-rtc-sdk-ng").ILocalVideoTrack;
type ICustomAudioTrack     = import("agora-rtc-sdk-ng").ICustomAudioTrack;

export interface Participant {
  uid: string | number;
  videoTrack?: import("agora-rtc-sdk-ng").ILocalVideoTrack | import("agora-rtc-sdk-ng").IRemoteVideoTrack;
  audioTrack?: import("agora-rtc-sdk-ng").IRemoteAudioTrack;
  isLocal: boolean;
  isSharingScreen?: boolean;
}

export interface AgoraRoomState {
  joined: boolean;
  isMuted: boolean;
  isSharing: boolean;
  screenStream: MediaStream | null;
  participants: Participant[];
  hostUid: string | number | null;
  error: string | null;
  toggleMic: () => Promise<void>;
  startScreenShare: () => Promise<void>;
  stopScreenShare: () => Promise<void>;
  leave: () => Promise<void>;
}

const MAX_PARTICIPANTS = 10;

export function useAgoraRoom(roomId: string, appId: string): AgoraRoomState {
  const clientRef           = useRef<IAgoraRTCClient | null>(null);
  const micTrackRef         = useRef<IMicrophoneAudioTrack | null>(null);
  const screenVideoTrackRef = useRef<ILocalVideoTrack | null>(null);
  const mixedAudioTrackRef  = useRef<ICustomAudioTrack | null>(null);
  const mixerRef            = useRef<MixerHandle | null>(null);
  const rawMicStreamRef     = useRef<MediaStream | null>(null);

  const [joined,       setJoined]       = useState(false);
  const [isMuted,      setIsMuted]      = useState(false);
  const [isSharing,    setIsSharing]    = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [hostUid,      setHostUid]      = useState<string | number | null>(null);
  const [error,        setError]        = useState<string | null>(null);

  // ── Init & Join ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!appId || !roomId) return;
    let cancelled = false;

    (async () => {
      try {
        const AgoraRTC = (await import("agora-rtc-sdk-ng")).default;
        AgoraRTC.setLogLevel(2);

        const client: IAgoraRTCClient = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
        clientRef.current = client;

        // ── Remote user published ────────────────────────────────────────
        client.on("user-published", async (user, mediaType) => {
          await client.subscribe(user, mediaType);

          setParticipants((prev) => {
            const exists = prev.find((p) => p.uid === user.uid);

            // Any remote video track = screen share (we never publish camera)
            const isSharingScreen = mediaType === "video";

            if (exists) {
              return prev.map((p) =>
                p.uid === user.uid
                  ? {
                      ...p,
                      videoTrack:      mediaType === "video" ? user.videoTrack : p.videoTrack,
                      audioTrack:      mediaType === "audio" ? user.audioTrack : p.audioTrack,
                      isSharingScreen: mediaType === "video" ? true : p.isSharingScreen,
                    }
                  : p
              );
            }

            if (prev.length >= MAX_PARTICIPANTS) return prev;
            return [
              ...prev,
              {
                uid:            user.uid,
                videoTrack:     mediaType === "video" ? user.videoTrack : undefined,
                audioTrack:     mediaType === "audio" ? user.audioTrack : undefined,
                isLocal:        false,
                isSharingScreen,
              },
            ];
          });

          if (mediaType === "audio" && user.audioTrack) {
            user.audioTrack.play();
          }
        });

        // ── Remote user unpublished ──────────────────────────────────────
        client.on("user-unpublished", (user, mediaType) => {
          setParticipants((prev) =>
            prev.map((p) =>
              p.uid === user.uid
                ? {
                    ...p,
                    videoTrack:      mediaType === "video" ? undefined : p.videoTrack,
                    audioTrack:      mediaType === "audio" ? undefined : p.audioTrack,
                    isSharingScreen: mediaType === "video" ? false    : p.isSharingScreen,
                  }
                : p
            )
          );
        });

        client.on("user-left", (user) => {
          setParticipants((prev) => prev.filter((p) => p.uid !== user.uid));
        });

        // ── Join ─────────────────────────────────────────────────────────
        const uid = await client.join(appId, roomId, null, null);
        if (cancelled) return;

        setHostUid(uid);

        // ── Mic track ────────────────────────────────────────────────────
        const micTrack = await AgoraRTC.createMicrophoneAudioTrack({
          encoderConfig: "music_high_quality_stereo",
          AEC: true,
          AGC: false,
          ANS: false,
        });

        if (cancelled) { micTrack.close(); return; }

        micTrackRef.current     = micTrack;
        rawMicStreamRef.current = new MediaStream([micTrack.getMediaStreamTrack()]);

        await client.publish([micTrack]);

        if (!cancelled) {
          setJoined(true);
          setParticipants([{ uid, isLocal: true }]);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(`Failed to join room: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId, roomId]);

  // ── Toggle Mic ───────────────────────────────────────────────────────────
  const toggleMic = useCallback(async () => {
    const track = micTrackRef.current;
    if (!track) return;
    await track.setEnabled(isMuted);
    setIsMuted((prev) => !prev);
  }, [isMuted]);

  // ── Start Screen Share ────────────────────────────────────────────────────
  const startScreenShare = useCallback(async () => {
    const client       = clientRef.current;
    const rawMicStream = rawMicStreamRef.current;
    if (!client || !rawMicStream || isSharing) return;

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: { echoCancellation: false, noiseSuppression: false, sampleRate: 48000 },
      });

      setScreenStream(displayStream);

      const { createAudioMixer } = await import("./audioMixer");
      const mixer = createAudioMixer(rawMicStream, displayStream);
      mixerRef.current = mixer;

      if (micTrackRef.current) await client.unpublish([micTrackRef.current]);

      const AgoraRTC = (await import("agora-rtc-sdk-ng")).default;

      const customAudioTrack = AgoraRTC.createCustomAudioTrack({
        mediaStreamTrack: mixer.track,
        encoderConfig: "music_high_quality_stereo",
      });
      mixedAudioTrackRef.current = customAudioTrack;

      const [videoTrack] = displayStream.getVideoTracks();
      const screenVideoTrack = AgoraRTC.createCustomVideoTrack({
        mediaStreamTrack: videoTrack,
        optimizationMode: "detail",
        bitrateMax: 4000,
      });
      screenVideoTrackRef.current = screenVideoTrack;

      await client.publish([customAudioTrack, screenVideoTrack]);

      setParticipants((prev) =>
        prev.map((p) =>
          p.isLocal ? { ...p, videoTrack: screenVideoTrack, isSharingScreen: true } : p
        )
      );

      displayStream.getVideoTracks()[0].addEventListener("ended", () => {
        stopScreenShare();
      });

      setIsSharing(true);
    } catch (err: unknown) {
      setError(`Screen share failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSharing]);

  // ── Stop Screen Share ─────────────────────────────────────────────────────
  const stopScreenShare = useCallback(async () => {
    const client = clientRef.current;
    if (!client || !isSharing) return;

    try {
      const toUnpublish = [mixedAudioTrackRef.current, screenVideoTrackRef.current].filter(Boolean) as never[];
      if (toUnpublish.length) await client.unpublish(toUnpublish);

      mixerRef.current?.destroy();          mixerRef.current = null;
      mixedAudioTrackRef.current?.close();  mixedAudioTrackRef.current = null;
      screenVideoTrackRef.current?.close(); screenVideoTrackRef.current = null;

      screenStream?.getTracks().forEach((t) => t.stop());
      setScreenStream(null);

      if (micTrackRef.current) await client.publish([micTrackRef.current]);

      setParticipants((prev) =>
        prev.map((p) =>
          p.isLocal ? { ...p, videoTrack: undefined, isSharingScreen: false } : p
        )
      );

      setIsSharing(false);
    } catch (err) {
      console.error("[stopScreenShare]", err);
    }
  }, [isSharing, screenStream]);

  // ── Leave ─────────────────────────────────────────────────────────────────
  const leave = useCallback(async () => {
    await stopScreenShare();
    micTrackRef.current?.close();
    micTrackRef.current = null;
    await clientRef.current?.leave();
    clientRef.current = null;
    setJoined(false);
    setParticipants([]);
  }, [stopScreenShare]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      micTrackRef.current?.close();
      mixerRef.current?.destroy();
      mixedAudioTrackRef.current?.close();
      screenVideoTrackRef.current?.close();
      clientRef.current?.leave().catch(() => {});
    };
  }, []);

  return { joined, isMuted, isSharing, screenStream, participants, hostUid, error,
           toggleMic, startScreenShare, stopScreenShare, leave };
}