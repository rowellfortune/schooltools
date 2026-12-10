/// <reference types="vitest" />
// Vite build and dev server config. Vitest reads the same file for unit tests.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Export the config: React plugin for JSX, node environment for pure-logic tests.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
