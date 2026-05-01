import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        couch: {
          bg:      "#0d0d0f",
          surface: "#141417",
          card:    "#1a1a1e",
          border:  "#2a2a30",
          muted:   "#9898a8",
          text:    "#e8e8f0",
          gold:    "#e8a338",
          amber:   "#f59e0b",
          red:     "#e85555",
          green:   "#4ade80",
        },
      },
      fontFamily: {
        display: ["'Playfair Display'", "Georgia", "serif"],
        body: ["'Inter'", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 24px oklch(0.6 0.12 80 / 0.15)",
        "glow-lg": "0 0 48px oklch(0.6 0.12 80 / 0.2)",
      },
    },
  },
  plugins: [],
};
export default config;
