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
        "score-bg": "#fafaf8",
        "panel-bg": "#f5f4f1",
        "border-subtle": "#e8e6e1",
        "accent-primary": "#2563eb",
        "accent-hover": "#1d4ed8",
        "text-primary": "#1a1a1a",
        "text-secondary": "#6b7280",
        "text-muted": "#9ca3af",
        "measure-highlight": "rgba(37, 99, 235, 0.12)",
        "measure-hover": "rgba(37, 99, 235, 0.06)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Menlo", "monospace"],
      },
      boxShadow: {
        panel: "0 1px 3px 0 rgba(0,0,0,0.06), 0 1px 2px -1px rgba(0,0,0,0.06)",
        card: "0 2px 8px 0 rgba(0,0,0,0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
