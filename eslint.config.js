import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import importPlugin from 'eslint-plugin-import';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Clean Architecture dependency rule:
 *   domain         -> depends on nothing
 *   application    -> depends on domain
 *   infrastructure -> depends on domain + application (implements ports)
 *   presentation   -> depends on domain + application (calls use cases)
 *   main           -> composition root, may depend on everything
 */
const boundaries = [
  // domain must not know about outer layers
  { target: './src/domain', from: './src/application' },
  { target: './src/domain', from: './src/infrastructure' },
  { target: './src/domain', from: './src/presentation' },
  { target: './src/domain', from: './src/main' },

  // application must not know about adapters or the composition root
  { target: './src/application', from: './src/infrastructure' },
  { target: './src/application', from: './src/presentation' },
  { target: './src/application', from: './src/main' },

  // infrastructure must not know about the delivery mechanism or composition root
  { target: './src/infrastructure', from: './src/presentation' },
  { target: './src/infrastructure', from: './src/main' },

  // presentation must not reach into infrastructure or the composition root
  { target: './src/presentation', from: './src/infrastructure' },
  { target: './src/presentation', from: './src/main' },
];

export default [
  {
    ignores: ['dist/**', 'coverage/**', 'node_modules/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    files: ['**/*.ts'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node },
    },
    plugins: {
      import: importPlugin,
    },
    settings: {
      'import/resolver': {
        typescript: { project: './tsconfig.json' },
        node: true,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'import/no-restricted-paths': ['error', { zones: boundaries }],
      'no-console': ['error', { allow: ['error'] }],
    },
  },
  eslintConfigPrettier,
];
