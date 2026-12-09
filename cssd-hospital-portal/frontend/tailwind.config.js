/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,jsx,ts,tsx}',
    './src/components/**/*.{js,jsx,ts,tsx}',
    './src/app/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: { 900: '#091E3E', 800: '#0F2A56', 700: '#163B73' },
        skybrand: { 500: '#06A3DA', 600: '#0589B8', 400: '#34C1F0' },
        sterile: { 50: '#F0F9FF', 100: '#E0F2FE' },
      },
    },
  },
  plugins: [],
};
