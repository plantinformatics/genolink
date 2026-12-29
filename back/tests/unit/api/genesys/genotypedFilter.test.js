process.env.BASE_PATH = "";

jest.mock("axios");
jest.mock("../../../../middlewares/logger");
jest.mock("../../../../models", () => ({
  SampleAccession: { findAll: jest.fn() },
}));

const { Op } = require("sequelize");
const axios = require("axios");
const request = require("supertest");
const config = require("../../../../config/appConfig");
const db = require("../../../../models");
const app = require("../../../../index");

const QUERY = "/api/genesys/accession/query?p=0&l=500&select=accessionNumber";
const OVERVIEW = "/api/genesys/overview?l=100";
const HYBRID_MODES = ["hybrid_internal_first", "hybrid_genesys_first"];
const originalMode = config.genotypeMappingSource;

let dbRows;
let genesysPages; // pages answered to the genotyped-accession listing
let failListingPage;

const completed = (...accessions) =>
  accessions.map((Accession) => ({ Accession, Sample: `${Accession}-S` }));

const isListing = ({ url }) =>
  url.pathname.endsWith("/acn/query") && url.searchParams.get("l") === "10000";

const upstreamCalls = () =>
  axios.post.mock.calls.map(([url, body]) => ({ url: new URL(url), body }));
const listingCalls = () => upstreamCalls().filter(isListing);
const finalCalls = (suffix) =>
  upstreamCalls().filter(
    (call) => call.url.pathname.endsWith(suffix) && !isListing(call),
  );
const tokenCalls = () => finalCalls("/oauth/token");

const send = (endpoint, body) => request(app).post(endpoint).send(body);

beforeEach(() => {
  config.genesysServer = "https://genesys.example";
  jest.clearAllMocks();
  dbRows = [];
  genesysPages = [[]];
  failListingPage = null;

  // Behaves like a case-insensitive column.
  db.SampleAccession.findAll.mockImplementation(async ({ where }) => {
    const wanted = where.Accession?.[Op.in]?.map((a) => a.toUpperCase());
    return dbRows.filter(
      (row) => !wanted || wanted.includes(row.Accession.toUpperCase()),
    );
  });

  axios.post.mockImplementation(async (rawUrl) => {
    const url = new URL(rawUrl);
    await new Promise((resolve) => setTimeout(resolve, 5));

    if (url.pathname === "/oauth/token") {
      return { data: { access_token: "fake-token" } };
    }

    if (isListing({ url })) {
      const page = Number(url.searchParams.get("p"));
      if (page === failListingPage) {
        throw Object.assign(new Error("upstream failed"), {
          response: { status: 502, data: "bad gateway" },
        });
      }
      return {
        data: {
          content: genesysPages[page].map((accessionNumber) => ({
            accessionNumber,
          })),
          totalPages: genesysPages.length,
          filterCode: "LISTCODE",
        },
      };
    }

    return {
      data: { content: [], totalElements: 7, filterCode: "FINALCODE" },
    };
  });
});

afterAll(() => {
  config.genotypeMappingSource = originalMode;
});

// Must run first: later tests reuse the cached Genesys token.
it("requests one Genesys token for concurrent cold requests", async () => {
  await Promise.all([send(QUERY, {}), send(OVERVIEW, {})]);

  expect(tokenCalls()).toHaveLength(1);
});

describe.each([
  ["query", QUERY, "/acn/query"],
  ["overview", OVERVIEW, "/acn/overview"],
])("genotyped=1 on %s", (_name, endpoint, upstreamPath) => {
  const search = async (body) => {
    const response = await send(`${endpoint}&genotyped=1`, body);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      content: [],
      totalElements: 7,
      filterCode: "FINALCODE",
    });

    const calls = finalCalls(upstreamPath);
    expect(calls).toHaveLength(1);
    expect(calls[0].url.searchParams.has("genotyped")).toBe(false);
    return calls[0].body;
  };

  describe("internal", () => {
    beforeEach(() => {
      config.genotypeMappingSource = "internal";
    });

    it("adds every completed internal accession once", async () => {
      dbRows = [
        ...completed("A1", "a1", "B2"),
        { Accession: "C3", Sample: "" },
      ];

      expect(await search({ _text: "x", genotyped: false })).toEqual({
        _text: "x",
        accessionNumbers: ["A1", "B2"],
      });
      expect(db.SampleAccession.findAll.mock.calls[0][0].where).toEqual({
        Status: "Completed",
        Sample: { [Op.ne]: null },
      });
      expect(listingCalls()).toHaveLength(0);
    });

    it("keeps only the requested accessions that are genotyped", async () => {
      dbRows = completed("A1", "B2");

      expect(
        await search({ accessionNumbers: [' "a1" ', "C3", "", "a1"] }),
      ).toEqual({ accessionNumbers: ["a1", "a1"] });
      expect(
        db.SampleAccession.findAll.mock.calls[0][0].where.Accession,
      ).toEqual({ [Op.in]: ["a1", "C3"] });
    });

    it("matches a very long request against the full list", async () => {
      dbRows = completed("R5", "OTHER");
      const accessionNumbers = Array.from({ length: 10001 }, (_, i) => `R${i}`);

      expect(await search({ accessionNumbers })).toEqual({
        accessionNumbers: ["R5"],
      });
      expect(
        db.SampleAccession.findAll.mock.calls[0][0].where,
      ).not.toHaveProperty("Accession");
    });

    it.each([
      ["the database has none", {}],
      ["no requested accession is genotyped", { accessionNumbers: ["C3"] }],
    ])("matches nothing when %s", async (_label, body) => {
      expect(await search(body)).toEqual({ accessionNumbers: ["__INVALID__"] });
    });
  });

  it("genesys: uses the Genesys flag without reading the database", async () => {
    config.genotypeMappingSource = "genesys";
    dbRows = completed("A1");

    expect(await search({ _text: "x", accessionNumbers: ["A1"] })).toEqual({
      _text: "x",
      genotyped: true,
    });
    expect(db.SampleAccession.findAll).not.toHaveBeenCalled();
    expect(listingCalls()).toHaveLength(0);
  });

  describe.each(HYBRID_MODES)("%s", (mode) => {
    beforeEach(() => {
      config.genotypeMappingSource = mode;
    });

    it("merges internal accessions with every Genesys page", async () => {
      dbRows = completed("A1", "B2");
      genesysPages = [["a1", "G1"], ["G2"], ["G3"], ["G4"], ["G5"], ["G6"]];

      expect(await search({ crop: ["wheat"] })).toEqual({
        crop: ["wheat"],
        accessionNumbers: [
          "A1",
          "B2",
          "G1",
          "G2",
          "G3",
          "G4",
          "G5",
          "G6",
        ],
      });

      const [first, ...rest] = listingCalls();
      expect(first.body).toEqual({ crop: ["wheat"], genotyped: true });
      expect(first.url.searchParams.has("f")).toBe(false);
      expect(rest.map(({ url }) => url.searchParams.get("p"))).toEqual([
        "1",
        "2",
        "3",
        "4",
        "5",
      ]);
      rest.forEach(({ url, body }) => {
        expect(url.searchParams.get("f")).toBe("LISTCODE");
        expect(body).toEqual({});
      });
    });

    it("lists Genesys accessions within the requested ones", async () => {
      dbRows = completed("A1");
      genesysPages = [["G1"]];

      expect(await search({ accessionNumbers: ["A1", "G1", "X"] })).toEqual({
        accessionNumbers: ["A1", "G1"],
      });
      expect(listingCalls()[0].body).toEqual({
        accessionNumbers: ["A1", "G1", "X"],
        genotyped: true,
      });
    });

    it.each([
      ["the database has none", {}],
      ["no requested accession is internal", { accessionNumbers: ["C3"] }],
    ])("falls back to the Genesys flag when %s", async (_label, filter) => {
      expect(await search({ _text: "x", ...filter })).toEqual({
        _text: "x",
        genotyped: true,
      });
      expect(listingCalls()).toHaveLength(0);
    });
  });

  it("returns 500 when the database fails", async () => {
    config.genotypeMappingSource = "internal";
    db.SampleAccession.findAll.mockRejectedValue(new Error("db down"));

    const response = await send(`${endpoint}&genotyped=1`, {});

    expect(response.status).toBe(500);
    expect(response.body.error.message).toBe("db down");
    expect(finalCalls(upstreamPath)).toHaveLength(0);
  });

  it("passes on the status of a failed Genesys page and retries next time", async () => {
    config.genotypeMappingSource = "hybrid_internal_first";
    dbRows = completed("A1");
    genesysPages = [["G1"], ["G2"]];
    failListingPage = 1;

    const response = await send(`${endpoint}&genotyped=1`, {});
    expect(response.status).toBe(502);
    expect(finalCalls(upstreamPath)).toHaveLength(0);

    failListingPage = null;
    expect(await search({})).toEqual({ accessionNumbers: ["A1", "G1", "G2"] });
  });

  it.each(["", "&genotyped=0", "&genotyped=true"])(
    "forwards the body untouched with '%s'",
    async (parameter) => {
      config.genotypeMappingSource = "hybrid_internal_first";
      dbRows = completed("A1");
      const body = { _text: "x", accessionNumbers: ["C3"], genotyped: true };

      expect((await send(`${endpoint}${parameter}`, body)).status).toBe(200);
      expect(finalCalls(upstreamPath)[0].body).toEqual(body);
      expect(db.SampleAccession.findAll).not.toHaveBeenCalled();
    },
  );
});

describe("genotyped=1 shared work", () => {
  beforeEach(() => {
    config.genotypeMappingSource = "hybrid_internal_first";
    dbRows = completed("A1");
    genesysPages = [["G1"], ["G2"]];
  });

  it("builds the list once for concurrent query and overview", async () => {
    const body = { _text: "x" };
    await Promise.all([
      send(`${QUERY}&genotyped=1`, body),
      send(`${OVERVIEW}&genotyped=1`, body),
    ]);

    expect(db.SampleAccession.findAll).toHaveBeenCalledTimes(1);
    expect(listingCalls()).toHaveLength(2);

    const expected = { _text: "x", accessionNumbers: ["A1", "G1", "G2"] };
    expect(finalCalls("/acn/query")[0].body).toEqual(expected);
    expect(finalCalls("/acn/overview")[0].body).toEqual(expected);
  });

  it("keeps different concurrent filters apart", async () => {
    await Promise.all([
      send(`${QUERY}&genotyped=1`, { _text: "x" }),
      send(`${QUERY}&genotyped=1`, { _text: "y" }),
    ]);

    expect(listingCalls()).toHaveLength(4);
    expect(
      finalCalls("/acn/query")
        .map(({ body }) => body._text)
        .sort(),
    ).toEqual(["x", "y"]);
  });

  it("does not cache the list between requests", async () => {
    await send(`${OVERVIEW}&genotyped=1`, {});
    dbRows = completed("A1", "NEW");
    await send(`${OVERVIEW}&genotyped=1`, {});

    expect(finalCalls("/acn/overview")[1].body.accessionNumbers).toContain(
      "NEW",
    );
  });
});

it("adds accessions of supplied genotype IDs, as the browser request did", async () => {
  config.genotypeMappingSource = "hybrid_internal_first";
  genesysPages = [["G1"]];
  db.SampleAccession.findAll.mockImplementation(async ({ where }) =>
    Array.isArray(where.Sample)
      ? [{ Accession: "FROM-ID", Sample: "ID1" }]
      : completed("A1"),
  );

  await send(`${QUERY}&genotyped=1`, { genotypeIds: ["ID1"] });

  expect(listingCalls()[0].body.accessionNumbers).toEqual(["FROM-ID"]);
  expect(finalCalls("/acn/query")[0].body).toEqual({
    genotypeIds: ["ID1"],
    accessionNumbers: ["A1", "G1", "FROM-ID"],
  });
});
