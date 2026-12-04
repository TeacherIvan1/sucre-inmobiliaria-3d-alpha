import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cal: '#F6F2EB',
        piedra: '#E7DFD2',
        teja: '#B85334',
        cedro: '#6B442A',
        obsidiana: '#151413',
        bronce: '#C69958',
        eucalipto: '#466758',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
