/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#0a1230", 900: "#0f1b3d", 800: "#17275a", 700: "#223677", 600: "#2f4590" },
        royal: { 50: "#eef2ff", 100: "#dfe6ff", 200: "#c2cffd", 500: "#3a5bea", 600: "#2848d6", 700: "#1f39ad" },
        violet: { 50: "#f5f0ff", 100: "#ebe1ff", 500: "#8b5cf6", 600: "#7c3aed", 700: "#6528c9" },
        emerald: { 50: "#ecfdf5", 100: "#d1fae5", 500: "#10b981", 600: "#059669", 700: "#047857" },
        mist: { 50: "#f7f8fb", 100: "#f1f3f8", 200: "#e3e7f0", 300: "#cdd3e1", 400: "#9aa3b8", 500: "#6b7489", 600: "#4b5368", 700: "#343b4d", 900: "#1c2333" },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', "system-ui", "sans-serif"],
        sans: ["Figtree", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,27,61,.06), 0 1px 1px rgba(15,27,61,.04)",
        lift: "0 12px 32px -12px rgba(15,27,61,.25)",
      },
      keyframes: {
        rise: { "0%": { opacity: 0, transform: "translateY(6px)" }, "100%": { opacity: 1, transform: "none" } },
        pop: { "0%": { transform: "scale(.96)", opacity: 0 }, "100%": { transform: "scale(1)", opacity: 1 } },
      },
      animation: { rise: "rise .5s cubic-bezier(.2,.8,.2,1) both", pop: "pop .18s ease-out both" },
    },
  },
  plugins: [],
};
