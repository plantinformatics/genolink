const fs = require("fs");
const os = require("os");
const path = require("path");
const express = require("express");
const request = require("supertest");
const {
  setFrontendCacheHeaders,
} = require("../../../utils/frontendCacheHeaders");

describe("frontend cache headers", () => {
  let distPath;
  let app;

  beforeAll(() => {
    distPath = fs.mkdtempSync(path.join(os.tmpdir(), "genolink-dist-"));
    fs.mkdirSync(path.join(distPath, "assets"));
    [
      "index.html",
      "genolinkbg.png",
      "assets/index-BxK3f9_a.js",
      "assets/index-D-x_12-Z.css",
      "assets/plain.js",
    ].forEach((file) => fs.writeFileSync(path.join(distPath, file), "x"));

    app = express();
    app.use(
      express.static(distPath, {
        setHeaders: setFrontendCacheHeaders(distPath),
      }),
    );
  });

  afterAll(() => fs.rmSync(distPath, { recursive: true }));

  it.each(["index-BxK3f9_a.js", "index-D-x_12-Z.css"])(
    "caches hashed asset %s for a year",
    async (file) => {
      const response = await request(app).get(`/assets/${file}`);

      expect(response.headers["cache-control"]).toBe(
        "public, max-age=31536000, immutable",
      );
    },
  );

  it.each(["/index.html", "/genolinkbg.png", "/assets/plain.js"])(
    "revalidates %s",
    async (url) => {
      const response = await request(app).get(url);
      expect(response.headers["cache-control"]).toBe("no-cache");

      const revalidated = await request(app)
        .get(url)
        .set("If-None-Match", response.headers.etag);
      expect(revalidated.status).toBe(304);
    },
  );
});
