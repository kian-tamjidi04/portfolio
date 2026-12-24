import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  base: '/portfolio/',
  plugins: [react()],
  build: {
    rolldownOptions: {
      // briefcase.html is the 3D briefcase preview, separate from the live page for now
      input: ['index.html', 'briefcase.html'],
    },
  },
});
