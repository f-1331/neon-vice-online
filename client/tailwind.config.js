/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        vice: {
          pink: '#ff2a85',
          cyan: '#00f0ff',
          gold: '#ffb347',
          purple: '#7c2ae8',
          night: '#090616',
          panel: '#120b24',
        },
      },
      fontFamily: {
        display: ['"Orbitron"', 'system-ui', 'sans-serif'],
        script: ['"Pacifico"', 'cursive'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'neon-pink': '0 0 18px rgba(255, 42, 133, 0.55)',
        'neon-cyan': '0 0 18px rgba(0, 240, 255, 0.45)',
      },
    },
  },
  plugins: [],
};
