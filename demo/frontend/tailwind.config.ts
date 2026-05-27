import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        jp: ["var(--font-jp)"],
      },
      colors: {
        // Tailwind 経由で参照したい場合のショートカット (基本は CSS 変数を直接使う)
        mv: {
          primary: "var(--mv-primary)",
          primaryWeak: "var(--mv-primary-weak)",
          accent: "var(--mv-accent)",
          text: "var(--mv-text)",
          textSub: "var(--mv-text-sub)",
          bg: "var(--mv-bg)",
          card: "var(--mv-card)",
          border: "var(--mv-border)",
          error: "var(--mv-error)",
          warn: "var(--mv-warn)",
        },
      },
      keyframes: {
        recPulse: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.55", transform: "scale(0.92)" },
        },
        waveBar: {
          "0%, 100%": { transform: "scaleY(0.35)" },
          "50%": { transform: "scaleY(1)" },
        },
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        recPulse: "recPulse 1.1s ease-in-out infinite",
        waveBar: "waveBar 0.9s ease-in-out infinite",
        fadeIn: "fadeIn 0.35s ease-out both",
        shimmer: "shimmer 1.8s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
