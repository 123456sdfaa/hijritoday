/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './src/**/*.{html,js,jsx,ts,tsx}',
    './public/**/*.html',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ── Islamic Green Palette (Emerald-based) ──
        islamic: {
          50:  '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',  // Primary brand green
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
          950: '#022c22',
        },

        // ── Gold Accent Palette ──
        gold: {
          50:  '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',  // Primary gold accent
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
          950: '#451a03',
        },

        // ── Slate Neutral Palette ──
        neutral: {
          50:  '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
      },

      fontFamily: {
        // Latin text — Inter for clean, modern readability
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        // Arabic text — Noto Sans Arabic for clear Arabic rendering
        arabic: ['"Noto Sans Arabic"', '"Noto Nastaliq Urdu"', 'sans-serif'],
        // Urdu text — Noto Nastaliq Urdu for proper Urdu calligraphic style
        urdu: ['"Noto Nastaliq Urdu"', '"Noto Sans Arabic"', 'sans-serif'],
        // Decorative / display font for headings
        display: ['Inter', 'system-ui', 'sans-serif'],
      },

      fontSize: {
        // Arabic/Urdu text often needs slightly larger sizes for readability
        'arabic-sm': ['0.875rem', { lineHeight: '1.75' }],
        'arabic-base': ['1rem', { lineHeight: '1.85' }],
        'arabic-lg': ['1.125rem', { lineHeight: '1.8' }],
        'arabic-xl': ['1.25rem', { lineHeight: '1.75' }],
      },

      spacing: {
        // Islamic geometric pattern grid units
        'geometric-xs': '0.25rem',
        'geometric-sm': '0.5rem',
        'geometric-md': '1rem',
        'geometric-lg': '1.5rem',
        'geometric-xl': '2.5rem',
      },

      borderRadius: {
        // Arch-inspired border radii reminiscent of Islamic architecture
        'arch': '2rem',
        'arch-lg': '3rem',
        'arch-xl': '4rem',
      },

      backgroundImage: {
        // Subtle geometric pattern for backgrounds
        'islamic-pattern': "url('/assets/images/pattern.svg')",
        'gradient-islamic': 'linear-gradient(135deg, var(--tw-gradient-from) 0%, var(--tw-gradient-via) 50%, var(--tw-gradient-to) 100%)',
      },

      boxShadow: {
        // Soft, warm shadow for card components
        'card': '0 1px 3px 0 rgba(0, 0, 0, 0.06), 0 1px 2px -1px rgba(0, 0, 0, 0.06)',
        'card-hover': '0 10px 15px -3px rgba(0, 0, 0, 0.08), 0 4px 6px -4px rgba(0, 0, 0, 0.08)',
        // Gold glow for highlighted elements
        'gold-glow': '0 0 15px 0 rgba(251, 191, 36, 0.3)',
        // Green glow for primary actions
        'green-glow': '0 0 15px 0 rgba(16, 185, 129, 0.3)',
      },

      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-right': 'slideRight 0.3s ease-out',
        'slide-left': 'slideLeft 0.3s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },

      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideRight: {
          '0%': { transform: 'translateX(-10px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        slideLeft: {
          '0%': { transform: 'translateX(10px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
      },

      // ── RTL Support Considerations ──
      // Tailwind v3+ supports logical properties via plugins.
      // Use `ms-*` / `me-*` (margin-start/end) and `ps-*` / `pe-*` (padding-start/end)
      // instead of `ml-*` / `mr-*` / `pl-*` / `pr-*` for RTL compatibility.
      // The `rtl:` variant can be used for direction-specific overrides.
      //
      // Example:
      //   <div class="ms-4 pe-2 rtl:ms-2 rtl:pe-4">
      //
      // For Arabic and Urdu layouts, set `dir="rtl"` on the <html> element
      // and use logical properties throughout.

      screens: {
        'xs': '475px',
      },
    },
  },

  plugins: [],
};
