/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#e6faf2',
          100: '#c2f4df',
          200: '#9eeecb',
          300: '#7ae8b8',
          400: '#56e2a4',
          500: '#26d07c',
          600: '#1fb668',
          700: '#189c54',
          800: '#118240',
          900: '#0a682c',
        },
        secondary: {
          50: '#e6f2f9',
          100: '#b3d9ef',
          200: '#80c0e5',
          300: '#4da7db',
          400: '#1a8ed1',
          500: '#005b90',
          600: '#004c79',
          700: '#003d62',
          800: '#002e4b',
          900: '#001f34',
        },
        accent: {
          light: '#f0fdfa',
          DEFAULT: '#ccfbf1',
          dark: '#5eead4',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-primary': 'linear-gradient(135deg, #26d07c 0%, #1fb668 100%)',
        'gradient-secondary': 'linear-gradient(135deg, #005b90 0%, #003d62 100%)',
        'gradient-soft': 'linear-gradient(135deg, #f0fdfa 0%, #e6f2f9 100%)',
      },
      boxShadow: {
        'soft': '0 2px 15px -3px rgba(0, 0, 0, 0.07), 0 10px 20px -2px rgba(0, 0, 0, 0.04)',
        'primary': '0 4px 20px -2px rgba(38, 208, 124, 0.3)',
        'secondary': '0 4px 20px -2px rgba(0, 91, 144, 0.3)',
      },
      animation: {
        'slide-up': 'slideUp 0.4s ease-out',
        'fade-in': 'fadeIn 0.3s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};
