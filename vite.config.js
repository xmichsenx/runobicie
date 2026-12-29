import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Build daje jeden plik dist/index.html, który działa po dwukliku (bez serwera).
export default defineConfig({
  plugins: [viteSingleFile()],
  server: { port: 5188, strictPort: true },
  build: { assetsInlineLimit: 1e8, chunkSizeWarningLimit: 5000 },
});
