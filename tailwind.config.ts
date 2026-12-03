import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        midnight: {
          950: "#050914",
          900: "#080E1E",
          850: "#0C1529",
          800: "#101B34",
          700: "#172544",
        },
        navy: {
          950: "#050914",
          900: "#080E1E",
          800: "#101B34",
          700: "#172544",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        display: ["var(--font-sora)", "var(--font-inter)", "system-ui", "sans-serif"],
        metric: ["var(--font-space)", "var(--font-inter)", "monospace"],
      },
      boxShadow: {
        glass: "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 18px 40px -18px rgba(2, 6, 23, 0.85)",
        glowCyan: "0 0 0 1px rgba(34, 211, 238, 0.25), 0 10px 30px -10px rgba(6, 182, 212, 0.22)",
      },
    },
  },
  plugins: [],
};

export default config;
