import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Serves a frozen version's folder (public/bento/) as GitHub Pages does. The dev server would answer
 * with the briefcase, which without 3D redirects to the folder again, forever.
 */
const versionFolders: Plugin = {
  name: 'version-folders',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      req.url = req.url?.replace(/^(\/portfolio\/bento\/)(?=\?|$)/, '$1index.html');
      next();
    });
  },
};

// https://vite.dev/config/
export default defineConfig({
  base: '/portfolio/',
  plugins: [react(), versionFolders],
});
