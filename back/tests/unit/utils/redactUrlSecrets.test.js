const redactUrlSecrets = require("../../../utils/redactUrlSecrets");

describe("redactUrlSecrets", () => {
  it.each([
    "/api/ping",
    "/api/genesys/accession/query?p=0&l=500&select=a%2Cb&genotyped=1",
    "/api/gigwa/brapi/v2/references?pageToken=2&tokenCount=3&empty=&flag",
  ])("leaves %s unchanged", (url) => {
    expect(redactUrlSecrets(url)).toBe(url);
  });

  it("redacts only secret values", () => {
    expect(
      redactUrlSecrets(
        "/x?a=1%202&gigwaSessionId=abc-123&b=%5B&token=t.t=&Password=p%26w&c",
      ),
    ).toBe(
      "/x?a=1%202&gigwaSessionId=[REDACTED]&b=%5B&token=[REDACTED]&Password=[REDACTED]&c",
    );
  });

  it.each([
    "access_token",
    "client-secret",
    "API_KEY",
    "user[password]",
    "password%5B%5D",
    "%67igwaSessionId",
  ])("recognises %s", (name) => {
    expect(redactUrlSecrets(`/x?${name}=hidden`)).toBe(
      `/x?${name}=[REDACTED]`,
    );
  });

  it("copes with a missing URL and malformed encoding", () => {
    expect(redactUrlSecrets(undefined)).toBeUndefined();
    expect(redactUrlSecrets("/x?%E0=1&token=hidden")).toBe(
      "/x?%E0=1&token=[REDACTED]",
    );
  });
});
