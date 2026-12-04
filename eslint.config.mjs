import { FlatCompat } from '@eslint/eslintrc';
const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const config = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  { ignores: ['.next/**', '.next-dev/**', 'dist/**', 'coverage/**', 'next-env.d.ts'] },
  { rules: { 'react-hooks/exhaustive-deps': 'off', '@next/next/no-img-element': 'off' } },
];
export default config;
