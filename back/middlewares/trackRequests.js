const logger = require("./logger");
const redactUrlSecrets = require("../utils/redactUrlSecrets");
const {
  getOrCreateVisitor,
  getRequestTrafficMetadata,
} = require("../utils/requestTraffic");

const rawBase = process.env.BASE_PATH || "";
const BASE_PATH = rawBase.replace(/\/+$/, "");

const getCleanPath = (req) => {
  return (req.originalUrl || req.url || req.path).split("?")[0];
};

const getMelbourneTimestamp = () => {
  return new Date().toLocaleString("en-AU", {
    timeZone: "Australia/Melbourne",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    hourCycle: "h23",
  });
};

const isStaticAsset = (path) => {
  const lowerPath = path.toLowerCase();

  return (
    lowerPath.includes("/assets/") ||
    lowerPath.endsWith(".js") ||
    lowerPath.endsWith(".css") ||
    lowerPath.endsWith(".map") ||
    lowerPath.endsWith(".png") ||
    lowerPath.endsWith(".jpg") ||
    lowerPath.endsWith(".jpeg") ||
    lowerPath.endsWith(".svg") ||
    lowerPath.endsWith(".ico") ||
    lowerPath.endsWith(".webp") ||
    lowerPath.endsWith(".gif") ||
    lowerPath.endsWith(".avif") ||
    lowerPath.endsWith(".woff") ||
    lowerPath.endsWith(".woff2") ||
    lowerPath.endsWith(".ttf") ||
    lowerPath.endsWith(".eot") ||
    lowerPath.endsWith(".json") ||
    lowerPath.endsWith(".txt") ||
    lowerPath.endsWith(".xml") ||
    lowerPath.endsWith(".pdf") ||
    lowerPath.endsWith(".csv")
  );
};

const isFrontendEntryPage = (req, path) => {
  if (req.method !== "GET") {
    return false;
  }

  if (!BASE_PATH) {
    return path === "/";
  }

  return path === BASE_PATH || path === `${BASE_PATH}/`;
};

const getUsageCategory = (req) => {
  if (req.usageCategoryOverride) {
    return req.usageCategoryOverride;
  }

  const path = getCleanPath(req);

  if (path.includes("/api/ping")) {
    return "health_check";
  }

  if (path.includes("/api/genesys/")) {
    return "passport_genesys_search";
  }

  if (path.includes("/api/gigwa/")) {
    return "genotype_gigwa_search";
  }

  if (path.includes("/api/internalApi/")) {
    return "internal_mapping_support";
  }

  if (path.includes("/api/")) {
    return "api_other";
  }

  if (isFrontendEntryPage(req, path)) {
    return "frontend_page_view";
  }

  return "frontend_other";
};

const trackRequests = (req, res, next) => {
  const path = getCleanPath(req);

  if (isStaticAsset(path)) {
    return next();
  }

  const startTime = Date.now();
  const { visitorId, isNewVisitor } = getOrCreateVisitor(req, res);

  res.on("finish", () => {
    const durationMs = Date.now() - startTime;
    const category = getUsageCategory(req);
    const trafficMetadata = getRequestTrafficMetadata(
      req,
      visitorId,
      !isNewVisitor,
    );

    logger.info(
      JSON.stringify({
        type: "request",
        timestamp: getMelbourneTimestamp(),
        method: req.method,
        path,
        originalUrl: redactUrlSecrets(req.originalUrl),
        statusCode: res.statusCode,
        responseTimeMs: durationMs,
        category,
        ...trafficMetadata,
      }),
    );
  });

  next();
};

module.exports = trackRequests;
