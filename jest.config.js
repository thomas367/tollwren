import { createDefaultPreset } from 'ts-jest';

export default {
    ...createDefaultPreset({
        tsconfig: {
            module: 'CommonJS',
            moduleResolution: 'Bundler',
            isolatedModules: true,
            verbatimModuleSyntax: false,
        },
    }),
    testEnvironment: 'node',
    testMatch: ['**/*.test.ts'],
    moduleNameMapper: {
        '^#test/(.*)$': '<rootDir>/test/$1',
        '^#(.*)$': '<rootDir>/src/$1',
    },
};
