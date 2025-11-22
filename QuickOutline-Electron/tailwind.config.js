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
        bg: {
          app: 'var(--bg-app)',
          panel: 'var(--bg-panel)',
          sidebar: 'var(--bg-sidebar)',
          header: 'var(--bg-header)',
        },
        fg: {
          primary: 'var(--fg-primary)',
          secondary: 'var(--fg-secondary)',
        },
        border: {
          DEFAULT: 'var(--border-color)',
        },
        input: {
          bg: 'var(--input-bg)',
          border: 'var(--input-border)',
        }
      }
    },
  },
  plugins: [],
}