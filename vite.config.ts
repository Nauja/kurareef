import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs, so the build works under https://<user>.github.io/<repo>/.
  base: './',
  plugins: [react()],
  css: {
    preprocessorOptions: {
      // Bootstrap 5 still relies on Sass features that are deprecated upstream.
      scss: { quietDeps: true, silenceDeprecations: ['import'] },
    },
  },
});
