import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF7F2',
        surface: '#FFFDF9',
        raised: '#F2ECE3',
        'raised-hover': '#E8DFD3',
        scene: '#1B1512',
        'scene-card': '#241C17',
        'scene-raised': '#2E241E',
        ink: '#221B16',
        secondary: '#61564C',
        muted: '#877B6F',
        'scene-text': '#FAF5EE',
        'scene-secondary': '#D1C5B8',
        'scene-muted': '#9C8F82',
        ember: {
          DEFAULT: '#B54B22',
          hover: '#9E3F1A',
          soft: '#F9EAE3',
          ink: '#8F3614',
        },
        sage: {
          DEFAULT: '#2F6F4E',
          soft: '#EAF3EE',
          ink: '#23563C',
        },
        negative: '#C23B3B',
      },
      fontFamily: {
        display: [
          'Plus Jakarta Sans',
          'DM Sans',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        sans: [
          'Plus Jakarta Sans',
          'DM Sans',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 2px 10px rgba(34, 27, 22, 0.04)',
        float: '0 14px 36px rgba(27, 21, 18, 0.14)',
      },
      transitionTimingFunction: {
        calm: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}

export default config
