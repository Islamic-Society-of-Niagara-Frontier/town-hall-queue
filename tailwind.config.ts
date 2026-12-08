import type { Config } from "tailwindcss";

// Colors come from CSS variables in src/app/globals.css — rebrand there.
const v = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: v("--brand"), fg: v("--brand-fg"), soft: v("--brand-soft") },
        surface: { DEFAULT: v("--surface"), raised: v("--surface-raised") },
        ink: { DEFAULT: v("--ink"), muted: v("--ink-muted") },
        accent: { DEFAULT: v("--accent"), light: v("--accent-light") },
        sky: v("--sky"),
        danger: v("--danger"),
        success: v("--success"),
      },
    },
  },
  plugins: [],
};
export default config;
