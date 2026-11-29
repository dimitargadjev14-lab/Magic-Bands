module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/{apps,packages,scripts}/**/*.test.{ts,tsx}'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          target: 'ES2022',
          module: 'commonjs',
          jsx: 'react-jsx',
          esModuleInterop: true,
          experimentalDecorators: true,
          emitDecoratorMetadata: false,
          strict: true,
        },
      },
    ],
  },
  moduleNameMapper: {
    '^@magic/contracts$': '<rootDir>/packages/contracts/src/index.ts',
    '^@magic/api-client$': '<rootDir>/packages/api-client/src/index.ts',
    '^@magic/ui$': '<rootDir>/packages/ui/src/index.tsx',
    '\\.css$': '<rootDir>/apps/web/test/style-mock.cjs',
  },
  collectCoverageFrom: [
    'apps/*/src/**/*.{ts,tsx}',
    'apps/*/app/**/*.{ts,tsx}',
    'packages/*/src/**/*.{ts,tsx}',
    'scripts/**/*.ts',
    '!**/*.test.{ts,tsx}',
    '!**/*.d.ts',
  ],
  coverageProvider: 'babel',
  coverageReporters: ['text', 'lcov', 'json-summary'],
  coverageThreshold: {
    global: { branches: 100, functions: 100, lines: 100, statements: 100 },
    './apps/**/*.{ts,tsx}': { branches: 100, functions: 100, lines: 100, statements: 100 },
    './packages/**/*.{ts,tsx}': { branches: 100, functions: 100, lines: 100, statements: 100 },
    './scripts/**/*.ts': { branches: 100, functions: 100, lines: 100, statements: 100 },
  },
  clearMocks: true,
};
