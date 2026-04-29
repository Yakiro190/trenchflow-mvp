import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        trench: {
          bg: "#050505",
          panel: "#0C0C0E",
          line: "#161618",
          green: "#3BF96D",
          red: "#FF4D67"
        }
      },
      boxShadow: {
        glass: "0 0 0 1px rgba(255,255,255,0.04), 0 30px 60px -40px rgba(0,0,0,0.9)"
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"]
      }
    }
  },
  plugins: []
};

export default config;
