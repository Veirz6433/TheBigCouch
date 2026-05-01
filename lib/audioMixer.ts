/**
 * audioMixer.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Mixes a microphone MediaStream and a screen-capture MediaStream (with audio)
 * into a single stereo audio track via the Web Audio API.
 *
 * Architecture:
 *
 *   micStream  ──► MediaStreamSource ──► GainNode(micGain)  ──┐
 *                                                              ├──► MediaStreamDestination ──► mixed AudioTrack
 *   screenStream ► MediaStreamSource ──► GainNode(screenGain) ┘
 *
 * The returned MixerHandle lets the caller:
 *   - read the combined `track` to publish via Agora
 *   - destroy the AudioContext when the session ends
 */

export interface MixerHandle {
  /** The combined stereo audio track — pass this to AgoraRTC.createCustomAudioTrack */
  track: MediaStreamTrack;
  /** Call this to update the microphone gain (0–1). Default: 1.0 */
  setMicGain: (value: number) => void;
  /** Call this to update the screen/movie gain (0–1). Default: 1.0 */
  setScreenGain: (value: number) => void;
  /** Tears down the AudioContext and frees resources */
  destroy: () => void;
}

/**
 * createAudioMixer
 *
 * @param micStream     - MediaStream from getUserMedia({ audio: true, video: false })
 * @param screenStream  - MediaStream from getDisplayMedia({ audio: true, video: true })
 * @returns MixerHandle containing the mixed track, gain setters, and a destroy function
 *
 * @throws Error if screenStream contains no audio track (user did not share tab audio)
 */
export function createAudioMixer(
  micStream: MediaStream,
  screenStream: MediaStream
): MixerHandle {
  const screenAudioTracks = screenStream.getAudioTracks();
  if (screenAudioTracks.length === 0) {
    throw new Error(
      "Screen capture contains no audio track. " +
        "Please check 'Share tab audio' when prompted by the browser."
    );
  }

  // ── 1. Create AudioContext ──────────────────────────────────────────────
  const ctx = new AudioContext({ sampleRate: 48000 });

  // ── 2. Sources ──────────────────────────────────────────────────────────
  // We pass only the audio tracks to avoid issues with video-only streams
  const micAudioStream = new MediaStream(micStream.getAudioTracks());
  const screenAudioStream = new MediaStream(screenAudioTracks);

  const micSource    = ctx.createMediaStreamSource(micAudioStream);
  const screenSource = ctx.createMediaStreamSource(screenAudioStream);

  // ── 3. Independent GainNodes for volume control ─────────────────────────
  const micGainNode    = ctx.createGain();
  const screenGainNode = ctx.createGain();

  micGainNode.gain.value    = 1.0; // mic at full volume
  screenGainNode.gain.value = 1.0; // movie audio at full volume

  // ── 4. Destination — outputs a MediaStream ──────────────────────────────
  const destination = ctx.createMediaStreamDestination();

  // ── 5. Wire the graph ───────────────────────────────────────────────────
  micSource.connect(micGainNode);
  screenSource.connect(screenGainNode);

  micGainNode.connect(destination);
  screenGainNode.connect(destination);

  // ── 6. Extract the single mixed track ──────────────────────────────────
  const [mixedTrack] = destination.stream.getAudioTracks();

  return {
    track: mixedTrack,

    setMicGain: (value: number) => {
      micGainNode.gain.setTargetAtTime(
        Math.max(0, Math.min(1, value)),
        ctx.currentTime,
        0.01 // 10 ms smoothing ramp
      );
    },

    setScreenGain: (value: number) => {
      screenGainNode.gain.setTargetAtTime(
        Math.max(0, Math.min(1, value)),
        ctx.currentTime,
        0.01
      );
    },

    destroy: () => {
      try {
        micSource.disconnect();
        screenSource.disconnect();
        micGainNode.disconnect();
        screenGainNode.disconnect();
        ctx.close();
      } catch {
        // Context may already be closed — safe to ignore
      }
    },
  };
}
