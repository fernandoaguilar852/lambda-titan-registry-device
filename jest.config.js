/**
 * jest.config.js — Pruebas unitarias de la Lambda (ts-jest).
 * La cobertura DEBE superar el 80% en statements, branches, functions y lines;
 * si baja, `npm test` falla.
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  // tsconfig aparte para las pruebas (agrega los tipos de jest sin tocar el de build)
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  setupFiles: ['<rootDir>/tests/setup-env.ts'],
  collectCoverage: true,
  collectCoverageFrom: ['src/**/*.ts'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text-summary', 'text', 'lcov'],
  coverageThreshold: {
    global: { statements: 80, branches: 80, functions: 80, lines: 80 },
  },
  clearMocks: true,
};
