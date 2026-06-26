/** White-label branding — override at build time via Vite env vars. */
export const branding = {
  name: import.meta.env.VITE_APP_NAME ?? "WaterCooler",
  tagline: import.meta.env.VITE_APP_TAGLINE ?? "Office water cooler rotation",
} as const;
