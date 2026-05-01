# 🛋️ The Big Couch

**Watch Party app with perfectly mixed movie audio — no ducking, no compression.**

Built with Next.js 14 App Router · TypeScript · Tailwind CSS · Agora RTC SDK v4 · Web Audio API

---

## How it works

Normal video calls (Discord, Zoom) use "Communication Mode" which ducks background audio.  
**The Big Couch** captures your tab audio via `getDisplayMedia` and mixes it with your mic using the Web Audio API's `AudioContext`, producing a single combined stereo track that Agora publishes at full quality.

```
Mic → GainNode ──┐
                  ├──► MediaStreamDestinationNode ──► Agora Custom Track
Tab → GainNode ──┘
```

---

## Quick Start

### 1. Prerequisites

- Node.js 18+
- A free [Agora account](https://console.agora.io/)
- Chrome 94+ (for Tab Capture audio)

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

```bash
cp .env.local.example .env.local
```

Edit `.env.local` and paste your Agora App ID:

```
NEXT_PUBLIC_AGORA_APP_ID=your_app_id_here
```

> **How to get your App ID:**
> 1. Log in to [console.agora.io](https://console.agora.io/)
> 2. Click **New Project** → name it → choose **Testing** mode (no token required for development)
> 3. Copy the **App ID** shown on the project card

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Usage

### As Host

1. Click **Create a Couch** on the home page — a unique Room ID is generated.
2. Copy the URL from the top bar and share it with friends.
3. Click **Share Screen**, then in the browser dialog:
   - Select the **tab** that is playing the movie.
   - ✅ Check **"Share tab audio"** (this is critical).
4. Your mic and the movie audio are merged at full, equal volume.

### As Guest

1. Open the link shared by the host.
2. The host's screen appears on the main stage.
3. You hear the movie audio mixed with the host's voice perfectly.

---

## Project Structure

```
the-big-couch/
├── app/
│   ├── globals.css            # Base styles + Tailwind
│   ├── layout.tsx             # Root layout (fonts, metadata)
│   ├── page.tsx               # Landing page (Create / Join)
│   └── room/
│       └── [roomId]/
│           └── page.tsx       # Theater-mode room
├── components/
│   └── VideoTile.tsx          # Reusable video participant tile
├── lib/
│   ├── audioMixer.ts          # Web Audio API mixer (the core innovation)
│   └── useAgoraRoom.ts        # Agora RTC hook (join, publish, screen share)
├── .env.local.example
└── README.md
```

---

## Audio Quality Settings

The app forces Agora into high-quality stereo mode:

```typescript
// In useAgoraRoom.ts
await client.setAudioProfile("music_high_quality_stereo");

AgoraRTC.createMicrophoneAudioTrack({
  encoderConfig: "music_high_quality_stereo",
  AEC: true,   // Echo cancellation on (prevents feedback)
  AGC: false,  // Auto-gain OFF (preserves movie audio dynamics)
  ANS: false,  // Noise suppression OFF (preserves music fidelity)
});
```

---

## Production Checklist

- [ ] Generate Agora tokens server-side (never expose App Certificate client-side)
- [ ] Add a `/api/token` route to generate short-lived RTC tokens
- [ ] Enable HTTPS (required for `getDisplayMedia` in production)
- [ ] Consider a signaling layer (e.g., Agora RTM or Socket.io) for "host" role management

---

## Browser Support

| Browser | Screen Share + Audio | Notes |
|---------|---------------------|-------|
| Chrome 94+ | ✅ Full support | Recommended |
| Edge 94+ | ✅ Full support | Chromium-based |
| Firefox | ⚠️ No tab audio | `getDisplayMedia` audio not supported |
| Safari | ❌ | No screen capture audio |
