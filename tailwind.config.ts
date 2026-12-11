import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#101C35", 900: "#0B1428", 800: "#101C35", 700: "#18284A", 600: "#233761" },
        brand: { DEFAULT: "#3478F6", 600: "#2563E0", 100: "#E6EEFE", 50: "#F1F6FF" },
        cyan: { DEFAULT: "#20C4D8", 600: "#14A9BC" },
        ink: { DEFAULT: "#0F1B33", muted: "#5B6B86" },
        surface: "#F4F7FB",
      },
      fontFamily: {
        sans: ["Inter Variable", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        arabic: ["Noto Sans Arabic Variable", "Inter Variable", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,28,53,.06), 0 8px 24px -8px rgba(16,28,53,.12)",
        glow: "0 10px 40px -10px rgba(52,120,246,.55)",
      },
      borderRadius: { xl2: "1.25rem" },
    },
  },
  plugins: [],
};
export default config;
