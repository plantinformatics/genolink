export default {
  testEnvironment: "jsdom",
  testMatch: ["<rootDir>/tests/**/*.test.{js,jsx,ts,tsx}"],
  setupFiles: ["<rootDir>/tests/setupEnv.cjs"],
  transform: {
    "\\.[jt]sx?$": [
      "babel-jest",
      {
        presets: [
          ["@babel/preset-env", { targets: { node: "current" } }],
          ["@babel/preset-react", { runtime: "automatic" }],
          "@babel/preset-typescript",
        ],
        plugins: ["./tests/importMetaEnvPlugin.cjs"],
      },
    ],
  },
  moduleNameMapper: {
    "\\.css$": "<rootDir>/tests/cssModuleStub.cjs",
    "^@/(.*)$": "<rootDir>/src/$1",
    "^shared-data/(.*)$": "<rootDir>/../shared-data/$1",
    "^axios$": "<rootDir>/node_modules/axios/dist/node/axios.cjs",
  },
};
