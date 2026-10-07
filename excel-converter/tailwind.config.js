/** @type {import('tailwindcss').Config} */
// Palet bawaan dipetakan ke rupa bersama web Puskesmas Mabu'un (src/rupa.css):
// kertas, tinta, dan satu aksen hijau tua.
const hijau = { 50: "#e6efe9", 100: "#d5e4da", 200: "#b9cfc1", 300: "#8fb09e", 400: "#4f7d68", 500: "#2b6a50", 600: "#1f5a43", 700: "#164433", 800: "#123a2b", 900: "#0e2e22" };
const merah = { 50: "#f4ddd8", 100: "#f0d0c9", 200: "#e3b3a9", 300: "#cf8a7d", 400: "#b4584a", 500: "#a03d2e", 600: "#8e2f22", 700: "#7a281d", 800: "#6b2219", 900: "#561b14" };
const kuning = { 50: "#f8f0dd", 100: "#f6e9cc", 200: "#e6d3a6", 300: "#d4b675", 400: "#bf9541", 500: "#a6781f", 600: "#7f570c", 700: "#6b4a0b", 800: "#5e430c", 900: "#4a350a" };

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        white: "#fffdf8",
        gray: { 50: "#efe9dc", 100: "#e8e1d2", 200: "#d8d0bf", 300: "#b9af9b", 400: "#858a83", 500: "#6a706b", 600: "#4f5752", 700: "#333a36", 800: "#1d2320", 900: "#1d2320" },
        blue: hijau, emerald: hijau, green: hijau, indigo: hijau,
        rose: merah, red: merah,
        amber: kuning, yellow: kuning,
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', '"Segoe UI"', "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
        serif: ['"Source Serif 4"', "Georgia", "serif"],
      },
      borderRadius: { DEFAULT: "2px", md: "2px", lg: "2px", xl: "2px", "2xl": "3px" },
    },
  },
  plugins: [],
}
