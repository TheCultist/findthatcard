import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "Consolas", "monospace"],
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        surface: "hsl(var(--surface))",
        "surface-muted": "hsl(var(--surface-muted))",
        accent: "hsl(var(--accent))",
        "accent-hover": "hsl(var(--accent-hover))",
        "accent-muted": "hsl(var(--accent-muted))",
        brand: "hsl(var(--brand))",
        "brand-hover": "hsl(var(--brand-hover))",
        "on-brand": "hsl(var(--on-brand))",
        "tok-type": "hsl(var(--tok-type))",
        "tok-color": "hsl(var(--tok-color))",
        "tok-number": "hsl(var(--tok-number))",
        "tok-tag": "hsl(var(--tok-tag))",
        "tok-legal": "hsl(var(--tok-legal))",
        border: "hsl(var(--border))",
        "border-muted": "hsl(var(--border-muted))",
        muted: "hsl(var(--muted))",
        "muted-soft": "hsl(var(--muted-soft))",
      },
      animation: {
        deal: "deal 0.45s cubic-bezier(0.22, 1, 0.36, 1) backwards",
        "progress-bar": "progress-bar 1.2s ease-in-out infinite",
      },
      keyframes: {
        // Only "from": each card lands on its own resting transform.
        deal: { from: { opacity: "0", transform: "translateY(24px)" } },
        "progress-bar": {
          from: { transform: "translateX(-100%)" },
          to: { transform: "translateX(350%)" },
        },
      },
    },
  },
  plugins: [],
  darkMode: "class",
};
export default config;
