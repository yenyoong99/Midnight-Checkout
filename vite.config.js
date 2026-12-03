// Static build with relative paths. three.js goes into its own chunk (cached apart from the game code);
// the boot entry is tiny so the loading screen paints at once (R23.4, R23.5).
export default {
  base: './',
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: { output: { advancedChunks: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] } } },
  },
};
