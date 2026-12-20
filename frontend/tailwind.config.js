import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fromClient = (relativePath) => path.join(__dirname, relativePath).replace(/\\/g, '/');

/** @type {import('tailwindcss').Config} */
export default {
  content: [fromClient('index.html'), fromClient('src/**/*.{js,ts,jsx,tsx}')],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#EEF3FB',
          100: '#D8E3F7',
          200: '#B2C8EE',
          300: '#7DA2E3',
          400: '#497BD4',
          500: '#2563EB',
          600: '#1455B8',
          700: '#0F418F',
          800: '#0B2B5E',
          900: '#061A3A',
          950: '#041126',
        },
        royal: {
          50: '#EFF4FF',
          100: '#DCE8FF',
          200: '#B8D0FE',
          300: '#84AEFC',
          400: '#4A83F6',
          500: '#2563EB',
          600: '#1455B8',
          700: '#0B3D91',
          800: '#0C3578',
          900: '#082557',
        },
        electric: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
        },
        sky: {
          50: '#F0F9FF',
          100: '#E0F2FE',
          200: '#BAE6FD',
          300: '#7DD3FC',
          400: '#38BDF8',
          500: '#0EA5E9',
          600: '#0284C7',
        },
        gold: {
          50: '#FEF9EB',
          100: '#FCF0CD',
          200: '#F7DF98',
          300: '#F0CA68',
          400: '#FFC629',
          500: '#D49E2A',
          600: '#B07B18',
          700: '#8A5B14',
        },
        brandpurple: {
          50: '#F5F3FF',
          100: '#EDE9FE',
          200: '#DDD6FE',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9',
        },
        brandteal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
        },
        softbg: '#F5F7FC',
        ice: {
          DEFAULT: '#EAF2FF',
          50: '#F4F7FC',
          100: '#EAF2FF',
          200: '#D6E4F8',
          300: '#BDD3F4',
        },
        ink: {
          DEFAULT: '#061A3A',
          muted: '#475B78',
          subtle: '#687C99',
        },
      },
      fontFamily: {
        sans: ['"Outfit Variable"', 'system-ui', 'sans-serif'],
        display: ['"Outfit Variable"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 6px 24px -6px rgba(7, 27, 58, 0.08), 0 2px 8px -2px rgba(20, 85, 184, 0.05)',
        premium: '0 22px 48px -12px rgba(7, 27, 58, 0.16), 0 8px 22px -6px rgba(37, 99, 235, 0.12)',
        'blue-glow': '0 10px 28px -6px rgba(37, 99, 235, 0.38)',
        'gold-glow': '0 10px 28px -6px rgba(229, 184, 75, 0.38)',
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'fade-in': 'fadeIn 0.45s ease-out forwards',
        'pop-in': 'popIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        'gradient-shift': 'gradientShift 8s ease infinite',
        float: 'float 6s ease-in-out infinite',
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.86)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        gradientShift: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
    },
  },
  plugins: [],
};
