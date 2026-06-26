/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: "#000000",
          surface: "#0d0d0d",
          card: "#141414",
          border: "#262626",
          lime: "#C8D400",
          cyan: "#00B4F1",
          green: "#009640",
          grey: "#707070",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg, #C8D400 0%, #009640 50%, #00B4F1 100%)",
        "brand-glow": "linear-gradient(180deg, rgba(200,212,0,0.12) 0%, rgba(0,150,64,0.08) 50%, rgba(0,180,241,0.12) 100%)",
      },
    },
  },
  plugins: [],
};
