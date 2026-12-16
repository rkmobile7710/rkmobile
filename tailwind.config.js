export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { navy: '#101827', brand: '#2563EB', accent: '#F59E0B', surface: '#F8FAFC', ink: '#1E293B' },
      fontFamily: { sans: ['Noto Sans', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 3px rgba(16,24,39,.08), 0 4px 16px rgba(16,24,39,.04)', lift: '0 10px 30px -8px rgba(16,24,39,.22)' },
    },
  },
  plugins: [],
}
