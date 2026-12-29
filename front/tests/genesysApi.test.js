import { countRemainingPages } from "../src/config/paging";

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
  const { genesysApi, genolinkInternalApi } = require("../src/pages/Home");
  const store = require("../src/redux/store").default;
  const post = jest.spyOn(genesysApi, "post").mockResolvedValue({
    content: [],
    totalElements: 0,
    filterCode: "code",
    suggestions: {},
  });
  const fetchRecords = jest
    .spyOn(genolinkInternalApi, "fetchGenotypeRecords")
    .mockResolvedValue([]);
  return { genesysApi, store, post, fetchRecords };
};

beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

const paramsOf = (url) => new URL(url, "http://localhost").searchParams;

test("'check for genotype' sends the caller's body unchanged with genotyped=1", async () => {
  const { genesysApi, store, post } = load();
  const body = { _text: "x", accessionNumbers: ["AGG 1 WHEA"] };

  await genesysApi.applyFilter(body, store.dispatch, true);

  expect(post).toHaveBeenCalledTimes(2);
  post.mock.calls.forEach(([url, sent]) => {
    expect(paramsOf(url).get("genotyped")).toBe("1");
    expect(sent).toBe(body);
  });
});

test("an ordinary search, initial load and reset do not send genotyped", async () => {
  const { genesysApi, store, post } = load();

  await genesysApi.applyFilter({}, store.dispatch, false);
  await genesysApi.fetchInitialQueryData(store.dispatch);
  await genesysApi.fetchInitialFilterData(store.dispatch);
  await genesysApi.resetFilter(store.dispatch, false);

  post.mock.calls.forEach(([url]) =>
    expect(paramsOf(url).has("genotyped")).toBe(false),
  );
});

test.each(["initial load", "reset"])(
  "%s restricts to genotyped accessions when asked",
  async (kind) => {
    const { genesysApi, store, post } = load();

    if (kind === "reset") {
      await genesysApi.resetFilter(store.dispatch, true);
    } else {
      const args = [store.dispatch, " ", false, []];
      await genesysApi.fetchInitialFilterData(...args, {}, true);
      await genesysApi.fetchInitialQueryData(...args, null, {}, true);
    }

    expect(post).toHaveBeenCalledTimes(2);
    post.mock.calls.forEach(([url]) =>
      expect(paramsOf(url).get("genotyped")).toBe("1"),
    );
  },
);

test.each([0, 1, 49, 50, 51, 500, 501, 1234])(
  "paging through %i rows loads every row once and then stops",
  async (total) => {
    const { genesysApi, store, post } = load();
    post.mockImplementation(async (url) => {
      const page = Number(paramsOf(url).get("p"));
      const size = Number(paramsOf(url).get("l"));
      return {
        content: Array.from({ length: total }, (_, i) => i).slice(
          page * size,
          (page + 1) * size,
        ),
        totalElements: total,
        filterCode: "code",
        suggestions: {},
      };
    });

    const filterCode = await genesysApi.applyFilter({}, store.dispatch, false);
    const state = () => store.getState().passport;
    const remaining = () =>
      countRemainingPages(state().totalAccessions, state().passportCurrentPage);

    while (remaining() > 0) {
      const before = remaining();
      await genesysApi.fetchMoreResults({
        filterCode,
        passportCurrentPage: state().passportCurrentPage,
        dispatch: store.dispatch,
        searchResults: state().searchResults,
      });
      expect(remaining()).toBe(before - 1);
    }

    expect(state().searchResults).toEqual(
      Array.from({ length: total }, (_, i) => i),
    );
  },
);

test("a page that arrives after a new search is dropped", async () => {
  const { genesysApi, store, post } = load();
  const { setSearchResults } = require("../src/redux/passport/passportActions");
  const oldRows = [{ accessionNumber: "old" }];
  const newRows = [{ accessionNumber: "new" }];
  store.dispatch(setSearchResults(oldRows));

  let respond;
  post.mockReturnValue(new Promise((resolve) => (respond = resolve)));
  const loading = genesysApi.fetchMoreResults({
    filterCode: "old",
    passportCurrentPage: 0,
    dispatch: store.dispatch,
    searchResults: oldRows,
  });
  store.dispatch(setSearchResults(newRows));
  respond({ content: [{ accessionNumber: "old 2" }] });
  await loading;

  expect(store.getState().passport.searchResults).toBe(newRows);
  expect(store.getState().passport.passportCurrentPage).toBe(0);
});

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
