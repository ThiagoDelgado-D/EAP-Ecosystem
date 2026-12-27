/** @type {import('jest').Config} */
const sharedProjectConfig = {
  preset: "ts-jest/presets/default-esm",
  testEnvironment: "node",
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: ".",
  transform: {
    "^.+\\.(t|j)s$": [
      "ts-jest",
      {
        useESM: true,
        tsconfig: "tsconfig.json",
      },
    ],
  },

  moduleNameMapper: {
    "^@learning-resource/domain$":
      "<rootDir>/../../learning-resource/domain/src",
    "^@learning-resource/application$":
      "<rootDir>/../../learning-resource/application/src",
    "^@learning-resource/infrastructure$":
      "<rootDir>/../../learning-resource/infrastructure/src",
    "^@pomodoro/domain$": "<rootDir>/../../pomodoro/domain/src",
    "^@pomodoro/application$": "<rootDir>/../../pomodoro/application/src",
    "^@pomodoro/infrastructure$": "<rootDir>/../../pomodoro/infrastructure/src",
    "^@user/domain$": "<rootDir>/../../user/domain/src",
    "^@user/application$": "<rootDir>/../../user/application/src",
    "^@user/infrastructure$": "<rootDir>/../../user/infrastructure/src",
    "^@recommendation/domain$": "<rootDir>/../../recommendation/domain/src",
    "^@recommendation/application$":
      "<rootDir>/../../recommendation/application/src",
    "^@recommendation/infrastructure$":
      "<rootDir>/../../recommendation/infrastructure/src",
    "^domain-lib$": "<rootDir>/../../shared/domain-lib/src",
    "^infrastructure-lib$": "<rootDir>/../../shared/infrastructure-lib/src",
    "^backup-envelope$": "<rootDir>/../../shared/backup-envelope/src",
    "^(\\.{1,2}/.+)\\.js$": "$1",
  },

  transformIgnorePatterns: [
    "node_modules/(?!(module-that-needs-transforming)/)",
  ],
};

const sqliteProject = {
  ...sharedProjectConfig,
  displayName: "sqlite",
  testRegex: String.raw`.*\.spec\.ts$`,
  setupFiles: ["<rootDir>/jest.sqlite-env.cjs"],
};

const postgresProject = {
  ...sharedProjectConfig,
  displayName: "postgres",
  testRegex: String.raw`/src/database/repositories/.*\.spec\.ts$`,
  setupFiles: ["<rootDir>/jest.postgres-env.cjs"],
};

/** @type {import('jest').Config} */
const config = {
  projects: process.env.TEST_DATABASE_URL
    ? [sqliteProject, postgresProject]
    : [sqliteProject],

  collectCoverageFrom: [
    "src/**/*.ts",
    "!src/**/*.spec.ts",
    "!src/**/*.test.ts",
  ],
  coverageDirectory: "./coverage",

  testTimeout: 30000,
};

module.exports = config;
