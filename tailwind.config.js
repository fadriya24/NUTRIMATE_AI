/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sage: {
          50: '#F3F6F2',
          100: '#E3EBE1',
          200: '#C7D7C4',
          300: '#A3BC9F',
          400: '#7F9E7A',
          500: '#5E7F5A',
          600: '#4A6747',
          700: '#3B5239',
          800: '#30422F',
          900: '#273626',
        },
        cream: {
          50: '#FCFBF8',
          100: '#F6F2EA',
          200: '#EFE8DA',
          300: '#E4D9C5',
        },
        warm: {
          white: '#FAF8F5',
          card: '#FFFFFF',
          border: '#E7E1D6',
        },
        charcoal: {
          50: '#F4F5F4',
          200: '#D1D5D2',
          400: '#7C837E',
          500: '#646B66',
          600: '#525854',
          700: '#3B403D',
          800: '#2B2F2C',
          900: '#1E211F',
        },
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(43, 47, 44, 0.06)',
        card: '0 10px 30px -6px rgba(43, 47, 44, 0.08)',
        lift: '0 16px 36px -8px rgba(74, 103, 71, 0.14)',
      },
    },
  },
  plugins: [],
};
