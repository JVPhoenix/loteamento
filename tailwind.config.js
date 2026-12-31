/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/pages/**/*.{ts,tsx}", "./src/components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        black1: "#2b2b2b",
        yellow1: "#ffcc29",
        brand: "#2e6b2f",
        brandDark: "#1f4d22",
        paper: "#2b2b2b",
        surface: "#1c1c1c",
        line: "#454545",
        // Gráficos: cores conferidas para daltonismo e contraste no fundo "surface"
        chartBlue: "#338ced",
        chartOrange: "#e76624",
        chartRed: "#eb6263",
      },
    },
  },
  plugins: [],
};
