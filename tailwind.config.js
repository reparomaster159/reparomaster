/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        petrol: {
          DEFAULT: '#01286F',
          card: '#0A3690',
          line: '#2A5BB5',
          soft: '#12449F',
        },
        accent: {
          DEFAULT: '#FF7A1A',
          hover: '#FF8F3D',
          ink: '#2A1205',
        },
      },
    },
  },
  plugins: [],
};
