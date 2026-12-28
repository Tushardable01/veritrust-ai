/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F5F6F8",
        ink: { DEFAULT: "#0E1527", raised: "#151D35", line: "#27314F", muted: "#8D98B5" },
        accent: { DEFAULT: "#3A4BD1", soft: "#E9EBFB", dark: "#8E9BFF" },
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
        serif: ["Iowan Old Style", "Palatino Linotype", "Palatino", "Book Antiqua", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
