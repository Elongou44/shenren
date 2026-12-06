import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // 漫威红蓝配色
        marvel: {
          red: "#E62429",
          redDark: "#A0181C",
          blue: "#1D4ED8",
          blueDark: "#1E3A8A",
          yellow: "#FFD400",
          energy: "#FFD400",
          ink: "#0A0A0A",
          paper: "#FFFBEF",
        },
      },
      fontFamily: {
        comic: ["Impact", "Arial Black", "sans-serif"],
        body: ["system-ui", "sans-serif"],
      },
      backgroundImage: {
        "halftone-red":
          "radial-gradient(circle, rgba(230,36,41,0.15) 1px, transparent 1px)",
        "halftone-blue":
          "radial-gradient(circle, rgba(29,78,216,0.15) 1px, transparent 1px)",
      },
      backgroundSize: {
        halftone: "8px 8px",
      },
      boxShadow: {
        comic: "6px 6px 0px 0px rgba(17,17,17,1)",
        "comic-sm": "3px 3px 0px 0px rgba(17,17,17,1)",
      },
    },
  },
  plugins: [],
};
export default config;
