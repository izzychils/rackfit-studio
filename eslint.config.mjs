import next from 'eslint-config-next';
import coreWebVitals from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'public/**',
      'ref/**',
      '.tmp/**',
      'next-env.d.ts',
      'playwright-report*/**',
      'test-results/**',
    ],
  },
  ...next,
  ...coreWebVitals,
  ...typescript,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // A file this long is doing more than one job. Split it.
      'max-lines': ['error', { max: 500, skipBlankLines: false, skipComments: false }],
    },
  },
  {
    // Buttons and inputs know nothing about clothes, so any page can use them.
    files: ['src/components/ui/**', 'src/lib/**', 'src/hooks/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features/*', '@/content', '@/content/*', '@/domain/*', '@/server/*', '@/three/*'],
              message: 'The shared kit stays free of app code. Pass what it needs as props.',
            },
          ],
        },
      ],
    },
  },
  {
    // The rules of the business do not depend on how they are shown or hosted.
    files: ['src/domain/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-dom',
                'next',
                'next/*',
                'three',
                'three/*',
                '@react-three/*',
                'zustand',
                '@/*',
                '**/server/**',
                '**/features/**',
                '**/content/**',
              ],
              message: 'src/domain must stay free of frameworks and app code.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**', 'src/components/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@/server/*', '**/server/**'], message: 'Server code holds secrets. Call it through an API route.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/server/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features/*', '**/features/**', 'three', '@react-three/*'],
              message: 'The server does not depend on the interface.',
            },
          ],
        },
      ],
    },
  },
  {
    // React Three Fiber animates by writing to scene objects inside useFrame.
    // That is its documented pattern, and it happens outside rendering.
    files: ['src/three/**', 'src/features/**/*Scene.tsx'],
    rules: { 'react-hooks/immutability': 'off' },
  },
  {
    files: ['tools/**', 'src/server/log.ts'],
    rules: { 'no-console': 'off' },
  },
];

export default config;
