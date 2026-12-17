import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["selector", '.market-day-root[data-md-mode="dark"]'],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#059669",
          dark: "#10B981",
          hover: "#047857",
        },
        debt: {
          DEFAULT: "#E11D48",
          dark: "#F43F5E",
        },
        credit: {
          DEFAULT: "#059669",
          dark: "#10B981",
        },
        surface: {
          light: "#FFFFFF",
          dark: "#151C28",
        },
        canvas: {
          light: "#F9FAFB",
          dark: "#0B0F17",
        },
      },
    },
  },
  plugins: [],
};
export default config;
