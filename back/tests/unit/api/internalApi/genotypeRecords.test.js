process.env.BASE_PATH = "";

jest.mock("axios");
jest.mock("../../../../middlewares/logger");
jest.mock("../../../../models", () => ({
  SampleAccession: { findAll: jest.fn() },
}));

const { Op } = require("sequelize");
const request = require("supertest");
const db = require("../../../../models");
const app = require("../../../../index");

const post = (body) =>
  request(app).post("/api/internalApi/genotype-records").send(body);

describe("POST /internalApi/genotype-records", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.SampleAccession.findAll.mockResolvedValue([]);
  });

  it("returns every row for the trimmed, deduplicated accessions", async () => {
    const rows = [
      {
        Accession: "AGG 1 WHEA",
        Sample: "S1",
        Status: "Completed",
        ServerUrl: "https://gigwa.example/",
      },
      {
        Accession: "AGG 1 WHEA",
        Sample: "S2",
        Status: "Completed",
        ServerUrl: null,
      },
      {
        Accession: "AGG 2 WHEA",
        Sample: null,
        Status: "Pending",
        ServerUrl: null,
      },
    ];
    db.SampleAccession.findAll.mockResolvedValue(rows);

    const response = await post({
      accessions: [" AGG 1 WHEA ", "AGG 1 WHEA", "AGG 2 WHEA", "UNKNOWN"],
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ rows });
    expect(db.SampleAccession.findAll).toHaveBeenCalledTimes(1);

    const options = db.SampleAccession.findAll.mock.calls[0][0];
    expect(options.attributes).toEqual([
      "Accession",
      "Sample",
      "Status",
      "ServerUrl",
    ]);
    // Only the accession is filtered, so rows of any Status are returned.
    expect(options.where).toEqual({
      Accession: { [Op.in]: ["AGG 1 WHEA", "AGG 2 WHEA", "UNKNOWN"] },
    });
  });

  it("returns an empty list when no accession is known", async () => {
    const response = await post({ accessions: ["UNKNOWN"] });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ rows: [] });
  });

  it("accepts exactly 10000 accessions", async () => {
    const accessions = Array.from({ length: 10000 }, (_, i) => `A${i}`);

    expect((await post({ accessions })).status).toBe(200);
  });

  it.each([
    ["a missing list", {}],
    ["a non-array list", { accessions: "A1" }],
    ["an empty list", { accessions: [] }],
    ["a blank entry", { accessions: ["A1", "  "] }],
    ["a non-string entry", { accessions: ["A1", 5] }],
    [
      "more than 10000 entries",
      { accessions: Array.from({ length: 10001 }, (_, i) => `A${i}`) },
    ],
  ])("rejects %s", async (_label, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: expect.any(String) });
    expect(db.SampleAccession.findAll).not.toHaveBeenCalled();
  });

  it("returns 500 when the database fails", async () => {
    db.SampleAccession.findAll.mockRejectedValue(new Error("db down"));

    const response = await post({ accessions: ["A1"] });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: "Internal server error" });
  });
});
