export default {
  testEnvironment: "jsdom",
  testMatch: ["<rootDir>/tests/**/*.test.{js,jsx}"],
  setupFiles: ["<rootDir>/tests/setupEnv.cjs"],
  transform: {
    "\\.jsx?$": [
      "babel-jest",
      {
        presets: [
          ["@babel/preset-env", { targets: { node: "current" } }],
          ["@babel/preset-react", { runtime: "automatic" }],
        ],
        plugins: ["./tests/importMetaEnvPlugin.cjs"],
      },
    ],
  },
  moduleNameMapper: {
    "\\.css$": "<rootDir>/tests/cssModuleStub.cjs",
    "^shared-data/(.*)$": "<rootDir>/../shared-data/$1",
    "^axios$": "<rootDir>/node_modules/axios/dist/node/axios.cjs",
  },
};
