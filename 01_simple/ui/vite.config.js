import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite configuration for React application
// Vite is a modern build tool that's faster than Webpack
// Uses native ES modules in development for instant HMR (Hot Module Replacement)
export default defineConfig({
  plugins: [react()],

  // Development server configuration
  server: {
    port: 3000,
    host: '0.0.0.0', // Listen on all interfaces (needed for Docker)
    strictPort: true, // Fail if port is already in use
  },

  // Build configuration for production
  build: {
    outDir: 'dist', // Output directory for production build
    sourcemap: false, // Disable source maps for smaller bundle size
  },
});
