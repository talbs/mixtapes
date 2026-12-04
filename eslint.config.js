import css from '@eslint/css';

export default [
  {
    files: ['src/**/*.css'],
    language: 'css/css',
    plugins: { css },
    rules: {
      ...css.configs.recommended.rules,
      'css/use-baseline': ['error', { available: 2026 }],
      'css/prefer-logical-properties': 'error',
      'css/no-invalid-properties': ['error', { allowUnknownVariables: true }],
    },
  },
];
