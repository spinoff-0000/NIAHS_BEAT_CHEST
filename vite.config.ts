import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  base: '/https://spinoff-0000.github.io/NIAHS_BEAT_CHEST/',
});
