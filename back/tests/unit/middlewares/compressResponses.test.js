process.env.BASE_PATH = "";

jest.mock("axios");
jest.mock("../../../middlewares/logger");
jest.mock("../../../models", () => ({
  SampleAccession: { findAll: jest.fn() },
}));

const http = require("node:http");
const { PassThrough } = require("node:stream");
const axios = require("axios");
const request = require("supertest");
const config = require("../../../config/appConfig");
const db = require("../../../models");
const app = require("../../../index");

const rows = Array.from({ length: 200 }, (_, i) => ({
  Accession: `A${i}`,
  Sample: null,
  Status: "Pending",
  ServerUrl: null,
}));

describe("response compression", () => {
  beforeEach(() => {
    db.SampleAccession.findAll.mockResolvedValue(rows);
  });

  it("compresses JSON for clients that accept it", async () => {
    const response = await request(app)
      .get("/api/internalApi/getGenotypeStatus")
      .set("Accept-Encoding", "gzip");

    expect(response.headers["content-encoding"]).toBe("gzip");
    expect(response.headers.vary).toContain("Accept-Encoding");
    expect(response.body).toEqual({ rows });
  });

  it("sends plain JSON to clients that do not", async () => {
    const response = await request(app)
      .get("/api/internalApi/getGenotypeStatus")
      .set("Accept-Encoding", "identity");

    expect(response.headers).not.toHaveProperty("content-encoding");
    expect(response.body).toEqual({ rows });
  });
});

describe("VCF export streaming", () => {
  const server = "https://gigwa.example.org";
  const originalServers = config.gigwaServers;
  const originalPollInterval = config.exportPollIntervalMs;
  let httpServer;

  beforeAll((done) => {
    config.gigwaServers = [server];
    config.exportPollIntervalMs = 1;
    httpServer = app.listen(0, "127.0.0.1", done);
  });

  afterAll((done) => {
    config.gigwaServers = originalServers;
    config.exportPollIntervalMs = originalPollInterval;
    httpServer.close(done);
  });

  it.each(["application/zip", "text/plain"])(
    "passes %s chunks through unbuffered and uncompressed",
    async (contentType) => {
      const firstChunk = Buffer.alloc(4096, "a");
      const lastChunk = Buffer.alloc(4096, "b");
      const length = String(firstChunk.length + lastChunk.length);
      const upstream = new PassThrough();

      axios.post.mockImplementation(async (url) =>
        url.endsWith("/exportData")
          ? { status: 200, data: "/gigwa/tmp/export.zip" }
          : { status: 200, data: { token: "token" }, headers: {} },
      );
      axios.head.mockResolvedValue({
        status: 200,
        headers: { "content-length": length },
      });
      axios.get.mockImplementation(async (_url, { headers, responseType }) => {
        if (responseType === "stream") {
          return {
            status: 200,
            headers: { "content-type": contentType, "content-length": length },
            data: upstream,
          };
        }
        return {
          status: 206,
          data:
            headers.Range === "bytes=0-1"
              ? Buffer.from("PK")
              : Buffer.from([0x50, 0x4b, 0x05, 0x06]),
        };
      });

      const session = await request(httpServer)
        .post("/api/gigwa/generateGigwaToken")
        .send({ selectedGigwaServer: server });
      const body = JSON.stringify({
        selectedGigwaServer: server,
        gigwaSessionId: session.body.gigwaSessionId,
        selectedCallSetDetails: [{ studyDbId: "study" }],
      });

      upstream.write(firstChunk);

      const received = await new Promise((resolve, reject) => {
        const req = http.request(
          {
            port: httpServer.address().port,
            host: "127.0.0.1",
            path: "/api/gigwa/exportData",
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(body),
              "Accept-Encoding": "gzip, br",
            },
          },
          (res) => {
            const chunks = [];
            // The upstream only finishes once the client has the first chunk,
            // so this test times out if the response is buffered.
            res.once("data", () => upstream.end(lastChunk));
            res.on("data", (chunk) => chunks.push(chunk));
            res.on("end", () =>
              resolve({ headers: res.headers, data: Buffer.concat(chunks) }),
            );
          },
        );
        req.on("error", reject);
        req.end(body);
      });

      expect(received.headers["content-encoding"]).toBe("identity");
      expect(received.headers["content-length"]).toBe(length);
      expect(received.data.equals(Buffer.concat([firstChunk, lastChunk]))).toBe(
        true,
      );
    },
  );
});
