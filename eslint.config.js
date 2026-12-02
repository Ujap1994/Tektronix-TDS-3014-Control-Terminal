// ESLint flat configuration.
// Run with: npm run lint   (auto-fix: npm run lint:fix)

import js from '@eslint/js';
import globals from 'globals';

const sharedRules = {
  'no-unused-vars': ['error', { args: 'after-used', argsIgnorePattern: '^_', caughtErrors: 'none' }],
  'prefer-const': 'error',
  'no-var': 'error',
  eqeqeq: ['error', 'always'],
  curly: ['error', 'multi-line'],
  'no-implicit-coercion': ['error', { allow: ['!!', '+'] }],
  'no-throw-literal': 'error',
  'no-return-await': 'off',
  'object-shorthand': ['error', 'always'],
  'prefer-template': 'error',
  'no-useless-concat': 'error',
  'no-shadow': ['error', { builtinGlobals: false }],
  'no-console': ['error', { allow: ['warn', 'error'] }]
};

export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'build/**', 'out/**', 'test-results/**']
  },
  js.configs.recommended,
  {
    files: ['src/main/**/*.js', 'src/shared/**/*.js', 'eslint.config.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.node }
    },
    rules: sharedRules
  },
  {
    files: ['src/preload/**/*.cjs'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.browser }
    },
    rules: sharedRules
  },
  {
    files: ['src/renderer/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.browser }
    },
    rules: sharedRules
  },
  {
    files: ['test/**/*.js', 'test/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.node }
    },
    rules: { ...sharedRules, 'no-console': 'off' }
  },
  {
    // Playwright scripts: page.evaluate() callbacks run inside the app window.
    files: ['scripts/**/*.mjs', 'scripts/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser }
    },
    rules: { ...sharedRules, 'no-console': 'off' }
  }
];
