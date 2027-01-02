/** @type {import('jest').Config} */
export default {
  testEnvironment: '<rootDir>/test/environment.cjs',
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  moduleNameMapper: {
    '\\.module\\.css$': '<rootDir>/test/cssModule.cjs',
    '\\.css$': '<rootDir>/test/emptyModule.cjs',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: {
    '\\.(m?js|tsx?)$': [
      '@swc/jest',
      {
        jsc: {
          target: 'es2022',
          parser: { syntax: 'typescript', tsx: true },
          transform: {
            react: { runtime: 'automatic' },
            // React Router asks Vite for this, and Jest has no `import.meta`.
            optimizer: { globals: { vars: { 'import.meta.hot': 'undefined' } } },
          },
        },
      },
    ],
  },
  // React Router is published as ES modules only, which Jest cannot read as they are.
  transformIgnorePatterns: ['/node_modules/(?!(react-router|@remix-run|cookie-es|turbo-stream)/)'],
};
