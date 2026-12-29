const path = require("path");

// Vite writes content-hashed names such as assets/index-BxK3f9_a.js, so a
// changed file always has a new URL.
const HASHED_ASSET = /^assets\/.+-[\w-]{8}\.\w+(?:\.map)?$/;

const IMMUTABLE = "public, max-age=31536000, immutable";
// Browsers may store the file but must check it with the ETag before each use.
const REVALIDATE = "no-cache";

const getFrontendCacheControl = (distPath, filePath) => {
  const relativePath = path
    .relative(distPath, filePath)
    .split(path.sep)
    .join("/");

  return HASHED_ASSET.test(relativePath) ? IMMUTABLE : REVALIDATE;
};

// setHeaders callback for express.static(distPath).
const setFrontendCacheHeaders = (distPath) => (res, filePath) => {
  res.setHeader("Cache-Control", getFrontendCacheControl(distPath, filePath));
};

module.exports = { REVALIDATE, setFrontendCacheHeaders };
