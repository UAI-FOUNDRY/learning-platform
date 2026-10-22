/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // EXACT THREE-COLOR PALETTE
        // 1. Mocha Cream — #E8DCC6 (70% — primary background, cards, main surfaces)
        mocha: {
          DEFAULT: '#E8DCC6',
          surface: '#F2E9DB',
          light: '#F5EEE2',
          dark: '#D8CCA',
        },
        // 2. Cosmic Latte — #B7A89A (20% — secondary sections, borders, muted backgrounds)
        cosmic: {
          DEFAULT: '#B7A89A',
          muted: '#DDD1C4',
          border: '#B7A89A',
          light: '#C9BEB3',
          dark: '#9A8A7C',
        },
        // 3. Deep Burgundy — #722F37 (10% — primary buttons, active navigation, highlights)
        burgundy: {
          DEFAULT: '#722F37',
          hover: '#5C242B',
          dark: '#3A151A',
          light: '#EFE5E6',
        },

        // Semantic mappings for compatibility across existing components:
        cream: {
          DEFAULT: '#E8DCC6',
          soft: '#F2E9DB',
        },
        'off-white': '#F2E9DB',
        'warm-brown': {
          DEFAULT: '#722F37',
          dark: '#351419',
          soft: '#4A2F33',
        },
        'brown-soft': '#4A2F33',
        'warm-border': '#B7A89A',

        // Accents mapped to Deep Burgundy / Cosmic Latte tones:
        terracotta: {
          DEFAULT: '#722F37',
          deep: '#5C242B',
          light: '#EFE5E6',
        },
        marigold: {
          DEFAULT: '#722F37',
          dark: '#5C242B',
          light: '#EFE5E6',
        },
        olive: {
          DEFAULT: '#722F37',
          light: '#EFE5E6',
          tint: '#DDD1C4',
        },
        teal: {
          DEFAULT: '#722F37',
          tint: '#DDD1C4',
          soft: '#E8DCC6',
        },
        plum: {
          DEFAULT: '#722F37',
          light: '#EFE5E6',
        },
        coral: {
          DEFAULT: '#722F37',
          light: '#EFE5E6',
        },
        peach: {
          DEFAULT: '#DDD1C4',
          soft: '#E8DCC6',
        },
        butter: {
          DEFAULT: '#F2E9DB',
          soft: '#E8DCC6',
        },
      },
      fontFamily: {
        serif: ['Fraunces', 'Lora', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        'warm-sm': '0 2px 5px rgba(114, 47, 55, 0.05)',
        'warm-md': '0 6px 16px -2px rgba(114, 47, 55, 0.08)',
        'warm-lg': '0 14px 28px -4px rgba(114, 47, 55, 0.12)',
        'warm-dark': '0 14px 30px -4px rgba(0, 0, 0, 0.35)',
      },
    },
  },
  plugins: [],
}
