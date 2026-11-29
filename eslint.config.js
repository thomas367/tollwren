import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
    {
        ignores: ['node_modules/**', 'dist/**', 'coverage/**'],
    },

    // JavaScript and TypeScript recommended rules
    {
        files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
        ...js.configs.recommended,
    },

    // TypeScript recommended rules
    ...tseslint.configs.recommended,

    // Node.js environment
    {
        files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
        languageOptions: {
            globals: globals.node,
        },
    },

    // Disable formatting rules that conflict with Prettier
    prettier,
);
