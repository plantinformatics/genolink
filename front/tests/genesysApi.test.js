const FIELDS = {
  "Accession Number": {
    apiParam: "accessionNumber",
    tsvHeader: "Accession Number",
  },
  "Genotype Status": { apiParam: "status", tsvHeader: "Genotype Status" },
  GenotypeID: { apiParam: "GenotypeID", tsvHeader: "GenotypeID" },
};

// The mapping source is fixed at build time, so each one needs fresh modules.
const load = (source = "hybrid_internal_first") => {
  jest.resetModules();
  process.env.GENOTYPE_MAPPING_SOURCE = source;
  const { genesysApi, genolinkInternalApi } = require("../src/api/clients");
  const post = jest.spyOn(genesysApi, "post").mockResolvedValue({
    content: [],
    totalElements: 0,
    filterCode: "code",
    suggestions: {},
  });
  const fetchRecords = jest
    .spyOn(genolinkInternalApi, "fetchGenotypeRecords")
    .mockResolvedValue([]);
  return { genesysApi, post, fetchRecords };
};

beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

describe("TSV export", () => {
  const accessions = ["AGG 1 WHEA", "AGG 2 WHEA", "AGG 3 WHEA", "X 4"];

  const prepare = (source) => {
    const api = load(source);
    api.post.mockImplementation(async (url) =>
      url.includes("genotype-ids")
        ? { Samples: [{ Accession: "AGG 1 WHEA", Sample: "GENESYS-1" }] }
        : {
            content: accessions.map((accessionNumber) => ({ accessionNumber })),
            totalElements: accessions.length,
            filterCode: "code",
          },
    );
    api.fetchRecords.mockResolvedValue([
      { Accession: "AGG 1 WHEA", Sample: "DB-1", Status: "Completed" },
      { Accession: "AGG 1 WHEA", Sample: "DB-2", Status: "Completed" },
      { Accession: "AGG 2 WHEA", Sample: null, Status: "Excluded" },
    ]);
    api.download = jest
      .spyOn(api.genesysApi, "downloadFile")
      .mockImplementation(() => {});
    return api;
  };

  test.each([
    ["internal", "DB-1, DB-2"],
    ["genesys", "GENESYS-1"],
    ["hybrid_internal_first", "DB-1, DB-2, GENESYS-1"],
    ["hybrid_genesys_first", "GENESYS-1, DB-1, DB-2"],
  ])("writes status and IDs for every row (%s)", async (source, ids) => {
    const { genesysApi, download, fetchRecords } = prepare(source);

    await genesysApi.downloadFilteredData({}, FIELDS, false);

    expect(fetchRecords.mock.calls).toEqual([[accessions]]);
    expect(download.mock.calls[0][0].split("\n")).toEqual([
      "Accession Number\tGenotype Status\tGenotypeID",
      `AGG 1 WHEA\tCompleted\t${ids}`,
      "AGG 2 WHEA\tExcluded\tN/A",
      "AGG 3 WHEA\tTBC\tN/A",
      "X 4\tN/A\tN/A",
    ]);
  });

  test("does not request records when neither column is selected", async () => {
    const { genesysApi, download, fetchRecords } = prepare();

    await genesysApi.downloadFilteredData(
      {},
      { "Accession Number": FIELDS["Accession Number"] },
      false,
    );

    expect(download).toHaveBeenCalled();
    expect(fetchRecords).not.toHaveBeenCalled();
  });

  test("fails instead of writing wrong statuses when records cannot load", async () => {
    const { genesysApi, download, fetchRecords } = prepare();
    fetchRecords.mockRejectedValue(new Error("offline"));

    await expect(
      genesysApi.downloadFilteredData({}, FIELDS, false),
    ).rejects.toThrow("offline");
    expect(download).not.toHaveBeenCalled();
  });
});
