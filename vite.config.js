// Static build with relative paths. Two pages: the website at / (index.html) and the game at /play/ (play/index.html).
// three.js goes into its own chunk (cached apart from the game code); the boot entry is tiny so the loading screen
// paints at once (R23.4, R23.5).
import { resolve } from 'node:path';

const root = import.meta.dirname;
export default {
  base: './',
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      input: { site: resolve(root, 'index.html'), play: resolve(root, 'play/index.html') },
      output: { advancedChunks: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] } },
    },
  },
};
