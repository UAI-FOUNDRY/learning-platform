/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // LearnSpace palette: cream backgrounds, burgundy accent, warm brown text.
        mocha: {
          DEFAULT: '#E8DCC6',
          surface: '#FAF6EE',
          card: '#FFFAF2',
          border: '#D8CBB5',
        },
        cosmic: {
          DEFAULT: '#B7A89A',
          light: '#DDD1C4',
          dark: '#938577',
        },
        burgundy: {
          DEFAULT: '#722F37',
          hover: '#5C242B',
          dark: '#4A1D23',
          light: '#8B3A44',
        },
        brown: {
          soft: '#3A271C',
          muted: '#634A3C',
          cream: '#FFFDF9',
        },
      },
      fontFamily: {
        sans: ['DM Sans', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: {
        'warm-sm': '0 2px 8px -2px rgba(58, 39, 28, 0.08), 0 1px 3px -1px rgba(58, 39, 28, 0.05)',
        'warm-md': '0 6px 20px -4px rgba(58, 39, 28, 0.12), 0 2px 6px -2px rgba(58, 39, 28, 0.06)',
        'warm-lg': '0 12px 32px -6px rgba(58, 39, 28, 0.16), 0 4px 12px -3px rgba(58, 39, 28, 0.08)',
      },
    },
  },
  plugins: [],
};
