require("dotenv").config();

const express = require("express");
const app = express();
const cors = require("cors");
const dbInit = require("./models/dbInit");
const routes = require("./routes");
const appConfig = require("./config/appConfig");
const compressResponses = require("./middlewares/compressResponses");
const trackRequests = require("./middlewares/trackRequests");
const errorHandler = require("./middlewares/errorHandler");
const {
  REVALIDATE,
  setFrontendCacheHeaders,
} = require("./utils/frontendCacheHeaders");
const path = require("path");

const rawBase = process.env.BASE_PATH || "";
const BASE_PATH = rawBase.replace(/\/+$/, "");
const distPath = path.join(__dirname, "dist");

app.use(cors());
app.use(compressResponses);
app.use(express.json({ limit: appConfig.jsonBodyLimit }));
app.use(trackRequests);

app.get(`${BASE_PATH}/api/ping`, (_req, res) =>
  res.json({ ok: true, base: BASE_PATH }),
);

app.use(`${BASE_PATH}/api`, routes);

app.use(`${BASE_PATH}/api`, (req, res) => {
  req.usageCategoryOverride = "api_not_found";

  return res.status(404).json({
    error: "API endpoint not found",
  });
});

app.use(
  BASE_PATH || "/",
  express.static(distPath, {
    index: false,
    setHeaders: setFrontendCacheHeaders(distPath),
  }),
);

const sendIndexHtml = (_req, res) => {
  res.sendFile(path.join(distPath, "index.html"), {
    headers: { "Cache-Control": REVALIDATE },
  });
};

app.get(BASE_PATH || "/", sendIndexHtml);

if (BASE_PATH) {
  app.get(`${BASE_PATH}/`, sendIndexHtml);
}

app.use((req, res) => {
  req.usageCategoryOverride = "invalid_or_suspicious_route";

  return res.status(404).json({
    error: "Not found",
  });
});

app.use(errorHandler);

module.exports = app;

if (require.main === module) {
  dbInit().then(() => {
    app.listen(appConfig.serverPort, () => {
      console.log(`Server listening on port ${appConfig.serverPort}`);
    });
  });
}
