import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    // Core-ът е чист TS, затова тестовете вървят в Node, без браузър.
    environment: 'node',
  },
});
