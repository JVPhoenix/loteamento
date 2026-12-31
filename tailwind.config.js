/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/pages/**/*.{ts,tsx}", "./src/components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Tela de toque: os botões pequenos crescem para caber o dedo
      screens: { touch: { raw: "(pointer: coarse)" } },
      // Todas chegam rápido e desaceleram. Sem movimento para quem pediu isso no aparelho (globals.css)
      keyframes: {
        page: { from: { opacity: "0", transform: "translateY(10px)" } },
        appear: { from: { opacity: "0" } },
        pop: { from: { opacity: "0", transform: "translateY(-6px) scale(0.97)" } },
        dialog: { from: { opacity: "0", transform: "translateY(16px) scale(0.97)" } },
        growUp: { from: { transform: "scaleY(0)" } },
        growRight: { from: { transform: "scaleX(0)" } },
        progress: { from: { transform: "scaleX(0)" }, to: { transform: "scaleX(0.9)" } },
      },
      animation: {
        page: "page 350ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        appear: "appear 300ms ease-out backwards",
        late: "appear 250ms ease-out 200ms backwards",
        pop: "pop 180ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        dialog: "dialog 260ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        growUp: "growUp 600ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        growRight: "growRight 700ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        progress: "progress 6s cubic-bezier(0.1, 0.8, 0.2, 1) 120ms both",
      },
      colors: {
        black1: "#2b2b2b",
        yellow1: "#ffcc29",
        brand: "#2e6b2f",
        brandHover: "#377e38",
        paper: "#2b2b2b",
        surface: "#1c1c1c",
        field: "#131313",
        raised: "#333333",
        raisedHover: "#414141",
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
