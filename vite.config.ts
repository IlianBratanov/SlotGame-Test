import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    // The core is pure TS, so tests run in Node, without a browser.
    environment: 'node',
  },
});
