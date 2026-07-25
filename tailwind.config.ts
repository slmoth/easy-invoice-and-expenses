import type { Config } from "tailwindcss";

// "Depot" design system — indigo + a sparingly-used lime accent, geometric
// headings, shadow-elevated cards. Single light theme by design (no OS dark
// mode to support), sized for tablet/laptop use (Surface devices in the
// field), not phone.
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f2f0fd",
          100: "#ece9fc",
          200: "#d3cdf7",
          300: "#b3a6f1",
          400: "#8f7bea",
          500: "#6d55e5",
          600: "#4c3ae3",
          700: "#3f2fc9",
          800: "#33269e",
          900: "#281f79",
        },
        lime: {
          DEFAULT: "#b7e828",
          soft: "#f2fbd6",
        },
        ink: {
          DEFAULT: "#2e2b4d",
          muted: "#726e93",
        },
        canvas: "#f8f8fd",
        surface: "#ffffff",
        "surface-2": "#f0eefb",
        line: "#e3e1f4",
        status: {
          draftFg: "#726e93",
          draftBg: "#efeefa",
          sentFg: "#1f7ea6",
          sentBg: "#e3f4fa",
          paidFg: "#1f9e6b",
          paidBg: "#e2f9ee",
          reviewFg: "#b3700a",
          reviewBg: "#fdf1d8",
        },
      },
      fontFamily: {
        sans: ['"Segoe UI"', "system-ui", "sans-serif"],
        head: ['"Century Gothic"', '"Segoe UI Semibold"', '"Segoe UI"', "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(45,40,90,.04), 0 6px 16px rgba(45,40,90,.05)",
      },
    },
  },
  plugins: [],
};

export default config;
