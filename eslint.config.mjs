import nextConfig from 'eslint-config-next'

const eslintConfig = [
  {
    ignores: ['.agents/**', 'public/assets/**', '.taste-skill/**'],
  },
  ...nextConfig,
  {
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      'react/no-unnecessary-client-directive': 'off',
      'react/no-danger': 'off',
      'import/no-unresolved': 'off',
      'import/no-anonymous-default-export': 'off',
      '@next/next/no-img-element': 'warn',
      '@next/next/no-html-link-for-pages': 'warn',
    },
  },
  {
    // AGENTS.md Rule 1: domain imports nothing from project except other domain files
    files: ['src/modules/**/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'next',
                'next/*',
                '@supabase/*',
                '@/shared/config/env',
                '@/shared/infra/*',
                '@/modules/*/application/*',
                '@/modules/*/infrastructure/*',
              ],
              message:
                'Domain layer must be pure TypeScript. It cannot import Next.js, Supabase, env, application, or infrastructure.',
            },
          ],
        },
      ],
    },
  },
  {
    // AGENTS.md Rule 2: application imports domain and its own ports only
    files: ['src/modules/**/application/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@supabase/*',
                '@/modules/*/infrastructure/*',
              ],
              message:
                'Application layer must import domain and its own ports only. It cannot touch infrastructure or external clients directly.',
            },
          ],
        },
      ],
    },
  },
  {
    // AGENTS.md Rule 3: app/ imports use cases through container.ts. Never import Supabase or third parties in app/.
    files: ['src/app/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/modules/*/infrastructure/*',
                '@/shared/infra/supabase/admin',
              ],
              message:
                'App layer must interact with use cases or container. Never import infrastructure adapters or admin client directly in app/.',
            },
          ],
        },
      ],
    },
  },
  {
    // AGENTS.md Rule 4: No cross-module imports of another module's internals (only its index.ts)
    files: ['src/modules/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/modules/*/domain/*',
                '@/modules/*/application/*',
                '@/modules/*/infrastructure/*',
              ],
              message:
                'No cross-module internal imports. Import only through the public API of the module (@/modules/<module>).',
            },
          ],
        },
      ],
    },
  },
]

export default eslintConfig
