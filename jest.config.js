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
    collectCoverageFrom: ['src/**/*.ts', '!src/**/*.test.ts', '!src/**/*.d.ts'],
    coverageDirectory: 'coverage',
    coverageReporters: ['text', 'html', 'lcov'],
    moduleNameMapper: {
        '^#test/(.*)$': '<rootDir>/test/$1',
        '^#(.*)$': '<rootDir>/src/$1',
    },
};
