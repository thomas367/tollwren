import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
    // Ignored directories
    {
        ignores: ['node_modules/**', 'dist/**', 'coverage/**'],
    },

    // JavaScript recommended rules
    {
        files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
        extends: [js.configs.recommended],
        languageOptions: {
            globals: globals.node,
        },
        rules: {
            eqeqeq: 'error',
            'no-var': 'error',
            'prefer-const': 'error',
            'no-duplicate-imports': [
                'error',
                {
                    allowSeparateTypeImports: true,
                },
            ],
        },
    },

    // TypeScript recommended rules
    {
        files: ['**/*.{ts,mts,cts}'],
        extends: [tseslint.configs.recommended],
    },

    // Type-aware TypeScript rules
    {
        files: ['src/**/*.{ts,mts,cts}'],
        extends: [tseslint.configs.recommendedTypeChecked],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
    },

    // Custom TypeScript rules
    {
        files: ['**/*.{ts,mts,cts}'],
        rules: {
            '@typescript-eslint/consistent-type-imports': [
                'error',
                {
                    prefer: 'type-imports',
                    fixStyle: 'separate-type-imports',
                },
            ],
            '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
            '@typescript-eslint/no-non-null-assertion': 'error',
            '@typescript-eslint/no-unused-vars': [
                'error',
                {
                    args: 'all',
                    argsIgnorePattern: '^_',
                    caughtErrors: 'all',
                    caughtErrorsIgnorePattern: '^_',
                },
            ],
        },
    },

    // Import and export sorting
    {
        files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
        plugins: {
            'simple-import-sort': simpleImportSort,
        },
        rules: {
            'simple-import-sort/imports': [
                'error',
                {
                    groups: [['^\\u0000'], ['^node:'], ['^@?\\w'], ['^#'], ['^\\.'], ['^']],
                },
            ],
            'simple-import-sort/exports': 'error',
        },
    },

    // Disable formatting rules that conflict with Prettier
    prettier,
);
