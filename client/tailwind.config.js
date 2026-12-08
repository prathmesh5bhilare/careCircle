export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        serif: ['Fraunces', 'Georgia', 'serif'],
      },
      colors: {
        forest: '#0F2E24',
        emeraldDeep: '#0B3B2D',
        terracotta: '#B44329',
        ocean: '#0B3B60',
        azure: '#0E6BA8',
        clinical: '#0D9488',
        royal: '#1D63DC',
        canvas: '#F4EFE6',
        surface: '#FFFFFF',
        ink: '#0F2E24',
        slateBody: '#355449',
        line: '#D6E2DA',
        verified: '#10B981',
        upcoming: '#F59E0B',
        alert: '#E11D48',
      },
      backgroundImage: {
        ocean: 'linear-gradient(135deg,#084C3E 0%,#0B5D4B 52%,#116E5A 100%)',
      },
      boxShadow: {
        clinical: '0 12px 32px -8px rgba(6,78,59,0.08)',
        glass: '0 12px 32px -8px rgba(6,78,59,0.08)',
      },
    },
  },
  plugins: [],
};
