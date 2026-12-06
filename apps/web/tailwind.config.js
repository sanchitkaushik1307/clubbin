/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        night: {
          bg: '#101014',
          secondary: '#17171F',
          card: '#20202B',
          elevated: '#282836',
        },
        ink: {
          primary: '#FAF8FF',
          secondary: '#A7A5B5',
          muted: '#737186',
        },
        vibe: {
          violet: '#9B6BFF',
          pink: '#FF5E9C',
          coral: '#FF8066',
          blue: '#55B8FF',
          lime: '#D7FF64',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
