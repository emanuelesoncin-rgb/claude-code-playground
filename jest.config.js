/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  testEnvironment: "node",
  setupFiles: ["./jest.setup.ts"],

  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },

  transform: {
    "^.+\\.(js|jsx|ts|tsx)$": ["babel-jest", { configFile: "./babel.config.js" }],
  },

  transformIgnorePatterns: [
    "node_modules/(?!(jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|react-navigation|@react-navigation/.*|@supabase|@sentry/.*|zustand|date-fns)",
  ],

  collectCoverageFrom: [
    "store/**/*.ts",
    "hooks/**/*.ts",
    "lib/**/*.ts",
    "supabase/functions/**/*.ts",
    "!**/*.d.ts",
    "!**/index.ts",
  ],

  coverageThresholds: {
    global: { branches: 70, functions: 75, lines: 75, statements: 75 },
  },

  coverageReporters: ["text", "lcov", "html"],

  testMatch: [
    "**/__tests__/**/*.(spec|test).[jt]s?(x)",
    "**/?(*.)+(spec|test).[jt]s?(x)",
  ],

  testPathIgnorePatterns: ["/node_modules/", "/.expo/"],
};
