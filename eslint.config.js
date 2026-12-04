// Lint: syntax errors and likely bugs (undefined names, unused variables, unreachable code).
// Runs in `npm run lint`, in `npm run check`, before every commit (.githooks/pre-commit) and in Kiro hooks (.kiro/hooks/).
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'node_modules/**', 'shots-out/**', 'guide/.vitepress/cache/**', 'guide/.vitepress/dist/**'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'eslint.config.js', 'vite.config.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser } },
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }] },
  },
  {
    files: ['public/play/sw.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'script', globals: { ...globals.serviceworker } },
  },
  {
    files: ['test/**/*.js', 'scripts/**/*.mjs', 'guide/.vitepress/**/*.mjs'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }] },
  },
];
