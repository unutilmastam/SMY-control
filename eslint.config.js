// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      'deploy/**',
      '**/dev-dist/**',
      '**/coverage/**',
      '**/.turbo/**',
      'design/**',
      'assets/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['packages/core/vite/push-sw.js'],
    languageOptions: { globals: globals.serviceworker },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // TanStack Router `throw redirect(...)` — rasmiy usul (Redirect obyekti).
      '@typescript-eslint/only-throw-error': [
        'error',
        { allow: [{ from: 'package', package: '@tanstack/router-core', name: 'Redirect' }] },
      ],
    },
  },
  {
    files: ['apps/smy/src/**/*.tsx', 'packages/ui/src/**/*.tsx', 'packages/core/src/**/*.tsx'],
    extends: [reactHooks.configs.flat['recommended-latest']],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/smy/src/**/*.tsx'],
    ignores: ['**/src/main.tsx', '**/*.test.tsx'],
    extends: [reactRefresh.configs.vite],
  },
  {
    // Ilovalar bir-biridan import qilmaydi — umumiy kod faqat packages/* da (CLAUDE.md §0).
    files: ['apps/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@smy/diler',
                '@smy/admin',
                '@smy/ombor',
                '@smy/kuryer',
                '@smy/smy',
                '@smy/api',
              ],
              message:
                "Ilovalar bir-biridan import qilmaydi — umumiy kodni packages/* ga ko'chiring.",
            },
            {
              group: ['**/apps/**', '../../*/src/**'],
              message: 'Boshqa ilova fayllarini import qilish taqiqlangan.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
