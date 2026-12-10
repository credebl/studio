import { defineConfig, globalIgnores } from 'eslint/config'

import globals from 'globals'
import js from '@eslint/js'
import nextVitals from 'eslint-config-next/core-web-vitals'
import prettierRecommended from 'eslint-plugin-prettier/recommended'
import react from 'eslint-plugin-react'
import tseslint from 'typescript-eslint'

// eslint-config-next registers its plugins (react, react-hooks, import,
// jsx-a11y, @next/next) for these files only.
const codeFiles = ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}']

// The selector that finds `process.env.NEXT_PUBLIC_*` (dot and bracket forms).
const publicEnvRead = (key) =>
  `MemberExpression[object.object.name='process'][object.property.name='env'][property.${key}=/^NEXT_PUBLIC_/]`
const publicEnvMessage =
  'Read NEXT_PUBLIC_* settings through the getters in @/config/publicConfig, inside a function or component.'

export default defineConfig([
  globalIgnores([
    // Defaults of eslint-config-next
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Project ignores (previously .eslintignore)
    '.cache/**',
    'public/**',
    'next.config.ts',
    'src/components/ui/**',
    'src/hooks/*',
    // ESLint 8 linted .js, .jsx, .ts and .tsx only (`--ext`); keep that scope.
    '**/*.{cjs,mjs,mts,cts}',
  ]),

  // Next.js (React, React Hooks, import, jsx-a11y and @next/next rules)
  ...nextVitals,
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: codeFiles, rules: react.configs.flat.recommended.rules },
  prettierRecommended,

  {
    linterOptions: {
      // ESLint 8 did not report stale eslint-disable comments.
      reportUnusedDisableDirectives: 'off',
    },
  },

  {
    files: codeFiles,
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.es2021, ...globals.node },
    },
    settings: {
      react: { version: 'detect' },
    },
    rules: {
      // React Compiler rules that eslint-plugin-react-hooks 7 (through
      // eslint-config-next 16) turns on. They are new checks, not part of the
      // rule set Studio used on ESLint 8; turn them on in their own change.
      'react-hooks/static-components': 'off',
      'react-hooks/use-memo': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/incompatible-library': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/globals': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/error-boundaries': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/set-state-in-render': 'off',
      'react-hooks/unsupported-syntax': 'off',
      'react-hooks/config': 'off',
      'react-hooks/gating': 'off',

      // Next.js rules
      '@next/next/no-img-element': 'off',
      // JavaScript rules
      'prefer-const': 'error',
      'no-var': 'error',
      'object-shorthand': 'error',
      'quote-props': ['error', 'as-needed'],
      quotes: ['error', 'single', { avoidEscape: true }],

      // TypeScript rules
      '@typescript-eslint/array-type': ['warn', { default: 'array' }],
      '@typescript-eslint/consistent-type-assertions': [
        'warn',
        { assertionStyle: 'as', objectLiteralTypeAssertions: 'never' },
      ],
      // React rules
      'react/jsx-fragments': ['warn', 'syntax'], // Shorthand syntax for React fragments
      'react/jsx-filename-extension': ['warn', { extensions: ['ts', 'tsx'] }],
      'react-hooks/rules-of-hooks': 'error', // Checks rules of Hooks
      'react-hooks/exhaustive-deps': 'warn', // Checks effect dependencies
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'prettier/prettier': 'warn',
      'import/no-absolute-path': 'off',
      'no-undef': 'off',
      'import/extensions': 'off',
      'import/no-named-as-default-member': 'off',
      'import/no-named-as-default': 'off',
      'import/prefer-default-export': 'off',
      'import/no-unresolved': 'error',
      'import/no-extraneous-dependencies': 'off',
      'max-lines': [
        'error',
        { max: 500, skipComments: true, skipBlankLines: true },
      ],
      'no-unused-vars': 'off',
      'no-console': 'error',
      'template-curly-spacing': 'error',

      'arrow-parens': 'warn',
      '@typescript-eslint/explicit-function-return-type': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'warn',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          vars: 'all',
          args: 'after-used',
          ignoreRestSiblings: true,
          // typescript-eslint 8 changed the default to 'all'; keep the
          // ESLint 8 behaviour of not checking catch clause parameters.
          caughtErrors: 'none',
        },
      ],
      '@typescript-eslint/no-use-before-define': 'error',
      complexity: ['error', 65],
      'array-callback-return': 'error',
      curly: 'error',
      'default-case': 'error',
      'default-case-last': 'error',
      'default-param-last': 'error',
      camelcase: [
        'error',
        {
          properties: 'always',
          ignoreImports: true,
          allow: ['server_tokens'],
          ignoreDestructuring: true,
          ignoreGlobals: true,
        },
      ],

      'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
      // Best Practices
      eqeqeq: 'error',
      'no-invalid-this': 'error',
      'no-return-assign': 'error',
      'no-unused-expressions': ['error', { allowTernary: true }],
      '@typescript-eslint/no-unused-expressions': [
        'error',
        { allowTernary: true },
      ],
      'no-useless-concat': 'error',
      'no-useless-return': 'error',
      'guard-for-in': 'error',
      'no-case-declarations': 'error',
      'no-empty-function': 'error',
      'no-implicit-coercion': 'error',
      'no-lone-blocks': 'error',
      'no-loop-func': 'error',
      'no-param-reassign': 'error',
      'no-return-await': 'error',
      'no-self-compare': 'error',
      'no-throw-literal': 'error',
      'no-useless-catch': 'error',
      'prefer-promise-reject-errors': 'error',
      'vars-on-top': 'error',
      yoda: 'error',
      'init-declarations': ['error', 'always'],
      'arrow-body-style': ['warn', 'as-needed'],
      'no-useless-constructor': 'error',
      'no-useless-rename': 'error',
      'prefer-destructuring': [
        'error',
        { array: true, object: true },
        { enforceForRenamedProperties: false },
      ],
      'prefer-numeric-literals': 'error',
      'prefer-rest-params': 'error',
      'prefer-spread': 'error',
      'sort-imports': [
        'error',
        { memberSyntaxSortOrder: ['none', 'all', 'multiple', 'single'] },
      ],

      // Stylistic Issues
      'array-bracket-spacing': 'error',
      'brace-style': ['error', '1tbs', { allowSingleLine: true }],
      'block-spacing': 'error',
      'comma-spacing': 'error',
      'comma-style': 'error',
      'computed-property-spacing': 'error',
      'func-call-spacing': 'error',
      'keyword-spacing': 'error',
      'no-mixed-operators': 'warn',
      'no-multiple-empty-lines': ['error', { max: 2, maxEOF: 1 }],
      'no-tabs': 'error',
      'no-unneeded-ternary': 'error',
      'no-whitespace-before-property': 'error',
      'nonblock-statement-body-position': 'error',
      'object-property-newline': [
        'error',
        { allowAllPropertiesOnSameLine: true },
      ],
      semi: ['error', 'never'],
      'semi-spacing': 'error',
      'space-before-blocks': 'error',
      'space-in-parens': 'error',
      'space-infix-ops': 'error',
      'space-unary-ops': 'error',

      // ES6
      'arrow-spacing': 'error',
      // allowParens: false is the setting eslint-config-prettier documents as
      // compatible: Prettier removes the parentheses the default allows.
      'no-confusing-arrow': ['error', { allowParens: false }],
      'no-duplicate-imports': 'error',
      'prefer-template': 'error',
    },
  },

  {
    // Admin console code must never log to the browser or server console.
    // The strict severity is the base rule; this block relaxes every other
    // file so existing app code may keep using console.warn/console.error.
    files: ['**/*.{js,jsx,ts,tsx}'],
    ignores: ['src/app/admin/**', 'src/app/api/admin/**', 'src/lib/server/**'],
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },

  {
    // Browser settings are read at run time through src/config/publicConfig.ts.
    // A direct reference would be frozen into the bundle by `next build`.
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    ignores: ['src/config/publicConfig.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: publicEnvRead('name'), message: publicEnvMessage },
        { selector: publicEnvRead('value'), message: publicEnvMessage },
      ],
    },
  },
])
