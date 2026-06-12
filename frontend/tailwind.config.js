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
        /*
         * Primary colours are defined as CSS variables in index.css so they
         * can be swapped at runtime by the theme-switcher in App.tsx.
         * We still register them here (as the default indigo palette) so
         * Tailwind generates classes like `from-primary-600`, `text-primary-500`
         * etc. that don't require opacity modifiers.
         *
         * Opacity-modified variants (primary-500/60 etc.) are NOT used inside
         * @apply – they're written as plain CSS rgba() in index.css instead,
         * because CSS-variable colours don't support the /xx modifier in @apply.
         */
        primary: {
          50:  'var(--primary-50)',
          100: 'var(--primary-100)',
          500: 'var(--primary-500)',
          600: 'var(--primary-600)',
          700: 'var(--primary-700)',
          900: 'var(--primary-900)',
        },
        slate: {
          950: '#030712',
          900: '#0f172a',
          800: '#1e293b',
          700: '#334155',
        },
        cyber: {
          blue:    '#3b82f6',
          indigo:  '#6366f1',
          purple:  '#a855f7',
          emerald: '#10b981',
          rose:    '#f43f5e',
          amber:   '#f59e0b',
        }
      },
      backdropBlur: {
        xs: '2px',
      }
    },
  },
  plugins: [],
}
