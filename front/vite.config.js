import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";
import { readFileSync } from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = __dirname;
const SHARED_DATA_DIR = path.resolve(__dirname, "../shared-data");
const { version: APP_VERSION } = JSON.parse(
  readFileSync(path.resolve(__dirname, "package.json"), "utf8"),
);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const rawBase = env.BASE_PATH || "";
  const BASE_PATH = rawBase.replace(/\/+$/, "");
  const allowedHosts = env.VITE_FRONTEND_ALLOWED_HOSTS
    ? env.VITE_FRONTEND_ALLOWED_HOSTS.split(",")
        .map((host) => host.trim())
        .filter(Boolean)
    : [];

  const VITE_BASE_FOR_BUILD = BASE_PATH ? `${BASE_PATH}/` : "/";
  const backendPort = parseInt(env.APP_PORT, 10) || 4000;
  const apiPath = `${BASE_PATH}/api` || "/api";

  return {
    base: mode === "development" ? "/dev/" : VITE_BASE_FOR_BUILD,

    plugins: [react()],

    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
        "shared-data": SHARED_DATA_DIR,
      },
    },

    define: {
      __BASE_PATH__: JSON.stringify(BASE_PATH),
      "import.meta.env.VITE_APP_VERSION": JSON.stringify(APP_VERSION),
      "import.meta.env.GENESYS_SERVER": JSON.stringify(
        env.GENESYS_SERVER || "",
      ),
      "import.meta.env.GENOTYPE_MAPPING_SOURCE": JSON.stringify(
        env.GENOTYPE_MAPPING_SOURCE || "",
      ),
    },

    server: {
      host: env.VITE_FRONTEND_DEV_HOST || "127.0.0.1",
      port: parseInt(env.VITE_FRONTEND_DEV_PORT, 10) || 3001,
      allowedHosts,
      proxy: {
        [apiPath]: {
          target: `http://127.0.0.1:${backendPort}`,
          changeOrigin: false,
        },
      },
      fs: {
        allow: [ROOT_DIR, SHARED_DATA_DIR],
      },
    },
  };
});
