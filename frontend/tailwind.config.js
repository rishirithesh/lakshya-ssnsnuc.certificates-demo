/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // SSN Lakshya branding
        ssn: {
          DEFAULT: "#012A4A",
          50: "#E9F5FB",
          100: "#D7EEF8",
          300: "#9FCDEB",
          500: "#012A4A",
          600: "#01263F",
        },
        ssnAccent: {
          DEFAULT: "#FFB703",
          100: "#FFF2D9",
          500: "#FFB703",
          600: "#E09A00",
        },
        // "Registration Marks" token system — a print-production instrument
        // aesthetic: cool ink/void surfaces, a technical drafting blue for
        // interactive/precision moments, and a burnt-copper accent reserved
        // for the "stamp" signature motif (generate/success states only).
        void: {
          DEFAULT: "#14161F",
          950: "#0D0E15",
          900: "#14161F",
          800: "#1C1F2C",
          700: "#262A3B",
          600: "#343A52",
        },
        paper: {
          DEFAULT: "#FCFBF8",
          50: "#FCFBF8",
          100: "#F4F2EC",
          200: "#E8E5DB",
        },
        graphite: {
          DEFAULT: "#4B5163",
          400: "#6B7288",
          500: "#4B5163",
          600: "#383D4C",
        },
        rule: {
          DEFAULT: "#3557E8",
          50: "#EEF1FD",
          100: "#DCE3FC",
          400: "#5B79EC",
          500: "#3557E8",
          600: "#2843C4",
          700: "#1F359C",
        },
        copper: {
          DEFAULT: "#B5541F",
          100: "#F3DECE",
          400: "#C97A44",
          500: "#B5541F",
          600: "#8F4118",
        },
        signal: {
          DEFAULT: "#1F9E7A",
          100: "#D3F0E6",
          500: "#1F9E7A",
          600: "#167A5F",
        },
        danger: {
          DEFAULT: "#C4392B",
          100: "#F7DBD7",
          500: "#C4392B",
          600: "#9C2D22",
        },
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "sans-serif"],
        body: ["var(--font-inter)", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      backgroundImage: {
        "grid-paper":
          "linear-gradient(to right, rgba(20,22,31,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,22,31,0.045) 1px, transparent 1px)",
      },
      backgroundSize: {
        "grid-sm": "16px 16px",
      },
      boxShadow: {
        panel: "0 1px 2px rgba(20,22,31,0.06), 0 8px 24px -12px rgba(20,22,31,0.18)",
        canvas: "0 4px 16px rgba(20,22,31,0.12), 0 24px 48px -24px rgba(20,22,31,0.28)",
      },
      keyframes: {
        "stamp-in": {
          "0%": { transform: "scale(1.4) rotate(-8deg)", opacity: "0" },
          "60%": { transform: "scale(0.94) rotate(1deg)", opacity: "1" },
          "100%": { transform: "scale(1) rotate(0deg)", opacity: "1" },
        },
        "marching-ants": {
          "0%": { strokeDashoffset: "0" },
          "100%": { strokeDashoffset: "16" },
        },
      },
      animation: {
        "stamp-in": "stamp-in 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
        "marching-ants": "marching-ants 0.6s linear infinite",
      },
    },
  },
  plugins: [],
};
