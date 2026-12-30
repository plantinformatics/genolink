process.env.BASE_PATH = "";

jest.mock("axios");
jest.mock("../../../middlewares/logger");
jest.mock("../../../models", () => ({
  SampleAccession: { findAll: jest.fn() },
}));

const axios = require("axios");
const request = require("supertest");
const logger = require("../../../middlewares/logger");
const app = require("../../../index");
const generateGerminateToken = require("../../../utils/generateGerminateToken");

const loggedText = () =>
  JSON.stringify(
    ["info", "warn", "error"].flatMap((level) => logger[level].mock.calls),
  );

describe("credentials in logs", () => {
  beforeEach(() => jest.clearAllMocks());

  it("does not log the Germinate token", async () => {
    axios.post.mockResolvedValue({ data: { token: "germinate-secret" } });

    await expect(
      generateGerminateToken({ body: { username: "u", password: "pw" } }),
    ).resolves.toBe("germinate-secret");

    expect(logger.info).toHaveBeenCalledWith(
      "Germinate token generated successfully.",
    );
    expect(loggedText()).not.toContain("germinate-secret");
  });

  it("redacts secrets in the request log but keeps the rest", async () => {
    await request(app).get(
      "/api/ping?gigwaSessionId=session-secret&page=2&password=pw-secret",
    );

    const entry = JSON.parse(logger.info.mock.calls.at(-1)[0]);
    expect(entry).toMatchObject({
      type: "request",
      path: "/api/ping",
      originalUrl:
        "/api/ping?gigwaSessionId=[REDACTED]&page=2&password=[REDACTED]",
      category: "health_check",
    });
    expect(loggedText()).not.toContain("-secret");
  });

  it("does not log request body fragments from JSON syntax errors", async () => {
    const response = await request(app)
      .post("/api/gigwa/generateGigwaToken")
      .set("Content-Type", "application/json")
      .send('{"password":hunter2}');

    expect(response.status).toBe(400);
    expect(logger.error).toHaveBeenCalledWith(
      "UnknownError: Request body is not valid JSON.",
    );
    expect(loggedText()).not.toContain("hunter2");
  });
});
