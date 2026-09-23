/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Paleta única de la app: usada por el dashboard, el detalle
        // de objeto, el inicio de sesión y todo lo demás.
        admin: {
          primary: '#003366',
          primaryLight: '#E8F0FE',
          accent: '#E6A100',
          bg: '#F4F6F9',
          card: '#FFFFFF',
          text: '#2C3E50',
          muted: '#7F8C8D',
          border: '#E2E8F0',
        },
        reportStatus: {
          lost: '#D9534F',
          found: '#2EC4B6',
          pending: '#FF9F1C',
          verified: '#2BA84A',
        },
      },
    },
  },
  plugins: [],
}