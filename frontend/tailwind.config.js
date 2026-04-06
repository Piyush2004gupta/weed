/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      borderRadius: {
        '20px': '20px',
      },
      backdropBlur: {
        xs: '2px',
      },
      colors: {
        primary: "#10b981",
        secondary: "#3b82f6",
        dark: "#0f172a",
      },
    },
  },
  plugins: [],
}
