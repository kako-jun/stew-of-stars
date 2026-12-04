import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{astro,html,js,ts,jsx,tsx,md,mdx}'],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        night: {
          950: '#0D0B26',
          900: '#14112F',
          800: '#1E1948',
          700: '#2A2260',
        },
        ivory: {
          DEFAULT: '#FAF5EA',
          dim: '#F1E9D8',
          mute: '#CFC6AE',
        },
        ink: {
          DEFAULT: '#2B2440',
          soft: '#57506E',
        },
        gold: {
          bright: '#E9C767',
          DEFAULT: '#B98A2F',
          deep: '#7C5A10',
          line: '#C9A94F',
        },
      },
      fontFamily: {
        display: ['Cinzel', 'serif'],
        'serif-en': ['"Cormorant Garamond"', 'serif'],
        mincho: ['"Shippori Mincho B1"', '"Hiragino Mincho ProN"', 'serif'],
        sans: ['"Zen Kaku Gothic New"', '"Hiragino Kaku Gothic ProN"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
