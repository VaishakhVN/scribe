import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/client',
  plugins: [react()],
  build: { outDir: '../../dist/client', emptyOutDir: true },
  // The trailing slash matters: '/api' would also capture the client module /api.ts.
  server: { port: 5173, strictPort: true, proxy: { '/api/': 'http://localhost:3000' } },
});
