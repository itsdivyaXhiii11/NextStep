/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#4F46E5', light: '#6D5EF8', dark: '#3730A3', soft: '#EEF2FF' },
        accent:  { DEFAULT: '#F59E0B', light: '#FCD34D' },
        sage:    { DEFAULT: '#6EE7B7', dark: '#059669' },
      },
      fontFamily: {
        display: ['Sora', 'system-ui', 'sans-serif'],
        body:    ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 12px 35px -18px rgba(15, 23, 42, 0.22)',
        glow: '0 14px 32px -14px rgba(79, 70, 229, 0.6)',
      },
    },
  },
  plugins: [],
}
