/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: '#141414',
        panel: '#1c1c1c',
        line: '#262626',
        brand: {
          400: '#59c8fa',
          500: '#29b6f6',
          600: '#149bd8',
        },
      },
      boxShadow: {
        glow: '0 18px 48px rgba(0, 0, 0, 0.28)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};
