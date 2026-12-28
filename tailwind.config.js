/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        studio: {
          cream: '#F6F5F0',
          sage: '#DCEAD9',
          emerald: '#1D5B3A',
          emeraldDark: '#16462C',
          border: '#E2E4DC',
          ink: '#1E2A22',
          muted: '#5C6960',
          wood: '#C8A984',
        },
      },
      boxShadow: {
        hud: '0 8px 24px -8px rgba(29, 43, 33, 0.16), 0 2px 6px rgba(29, 43, 33, 0.08)',
        card: '0 14px 36px -14px rgba(29, 43, 33, 0.2), 0 2px 8px rgba(29, 43, 33, 0.06)',
      },
    },
  },
  plugins: [],
};
