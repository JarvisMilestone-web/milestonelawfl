import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#060d1a",
          900: "#081527",
          800: "#0b1a2e",
          700: "#12253f",
          600: "#1a2d4a",
          500: "#24395c",
          DEFAULT: "#0b1a2e",
          light: "#1a2d4a",
        },
        gold: {
          700: "#806115",
          600: "#8f701f",
          500: "#b8942e",
          400: "#d1aa40",
          300: "#e3c56a",
          200: "#efdc9a",
          100: "#f6ecd6",
          DEFAULT: "#b8942e",
          light: "#e3c56a",
        },
        ivory: {
          50: "#fdfcf9",
          100: "#fbfaf7",
          200: "#f3ecdf",
          300: "#e7dece",
        },
        cream: {
          DEFAULT: "#fbfaf7",
          warm: "#f3ecdf",
        },
        ink: {
          900: "#131c2b",
          700: "#2b3648",
          500: "#4d5a72",
          400: "#66728a",
          DEFAULT: "#131c2b",
        },
        coastal: {
          600: "#2c5f7c",
          500: "#3d7ea6",
          100: "#e8f1f6",
        },
        teal: {
          700: "#1c5a53",
          600: "#22766c",
          400: "#5fbfb2",
          300: "#8fd6cb",
          100: "#e2f0ec",
        },
        amber: { 100: "#fcefd6", 800: "#7a4b12" },
        success: { 600: "#1f7a4d", 100: "#e6f4ec" },
        danger: { 600: "#b3352c", 100: "#fbeae8" },
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        "4xl": "1.75rem",
      },
      boxShadow: {
        card: "0 1px 2px rgb(8 21 39 / 0.04), 0 18px 40px -26px rgb(8 21 39 / 0.22)",
        "card-hover": "0 2px 4px rgb(8 21 39 / 0.05), 0 26px 52px -24px rgb(8 21 39 / 0.3)",
        header: "0 1px 0 rgb(8 21 39 / 0.06)",
        gold: "0 12px 26px -12px rgb(184 148 46 / 0.65)",
      },
      keyframes: {
        rise: {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        fade: { from: { opacity: "0" }, to: { opacity: "1" } },
        pop: {
          from: { opacity: "0", transform: "translateY(-6px) scale(0.985)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        // A dot crossing a line from right to left: one status, sent one way.
        travel: {
          "0%": { left: "100%", opacity: "0" },
          "12%": { opacity: "1" },
          "88%": { opacity: "1" },
          "100%": { left: "0%", opacity: "0" },
        },
      },
      animation: {
        rise: "rise 520ms cubic-bezier(0.2, 0.7, 0.2, 1) both",
        fade: "fade 240ms ease-out both",
        pop: "pop 160ms cubic-bezier(0.2, 0.7, 0.2, 1) both",
        travel: "travel 2.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
