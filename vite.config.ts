import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // Use /until-christmas/ for GitHub Pages production builds & production preview; / during local dev
  base: mode === 'development' ? '/' : '/until-christmas/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          gsap: ['gsap']
        }
      }
    }
  },
  server: {
    host: true,
    port: 5173
  }
}));
