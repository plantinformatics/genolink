// The app keeps its store and API clients in module singletons, so every test
// loads fresh modules, including the React they are bound to.
process.env.RTL_SKIP_AUTO_CLEANUP = "true";
let act, cleanup, fireEvent, screen, waitFor;

const SERVER = "https://gigwa.example";
const rows = Array.from({ length: 120 }, (_, i) => ({
  accessionNumber: `AGG ${i + 1} WHEA`,
  accessionName: `Name ${i + 1}`,
  uuid: `uuid-${i + 1}`,
}));

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};

const recordsFor = (accessions) => ({
  rows: accessions.map((Accession) => ({
    Accession,
    Sample: `S-${Accession}`,
    Status: "Completed",
    ServerUrl: SERVER,
  })),
});

/** Renders the whole app against a fake backend; `overrides` maps path to reply. */
const start = (search = "", overrides = {}) => {
  jest.resetModules();
  window.history.replaceState({}, "", `/${search}`);
  localStorage.clear();
  const testingLibrary = require("@testing-library/react");
  ({ act, cleanup, fireEvent, screen, waitFor } = testingLibrary);
  const { Provider } = require("react-redux");
  const { default: Home } = require("../src/pages/Home");
  const BaseApi = require("../src/api/BaseApi").default;
  const store = require("../src/redux/store").default;
  const requests = [];

  const replies = {
    "/accession/query": (params) => {
      const [page, size] = [Number(params.get("p")), Number(params.get("l"))];
      return {
        content: rows.slice(page * size, (page + 1) * size),
        totalElements: rows.length,
        filterCode: "code",
      };
    },
    "/overview": () => ({ suggestions: {}, overview: {} }),
    "/subset/filter": () => ({ content: [], totalPages: 1 }),
    "/genotype-ids": () => ({ Samples: [] }),
    "/genotype-records": (_, body) => recordsFor(body.accessions),
    "/searchSamplesInDatasets": () => ({
      combinedResult: [],
      uniqueGermplasmPresence: [],
      datasetNames: [],
      numberOfGenesysAccessions: 1,
      numberOfPresentAccessions: 0,
      numberOfMappedAccessions: 0,
      accessionPlusAccessionName: [],
    }),
    "/mapGenotypIdToAccession": () => ["agg 7 whea"],
    "/mapPreferredAliasToAccession": () => ["agg 8 whea"],
    ...overrides,
  };

  const post = async function (endpoint, body) {
    const url = new URL(endpoint, "http://localhost");
    requests.push({ path: url.pathname, params: url.searchParams, body });
    const key = Object.keys(replies).find((k) => url.pathname.endsWith(k));
    return key ? replies[key](url.searchParams, body) : {};
  };
  jest.spyOn(BaseApi.prototype, "post").mockImplementation(post);

  testingLibrary.render(
    <Provider store={store}>
      <Home />
    </Provider>,
  );
  const sent = (suffix) => requests.filter((r) => r.path.endsWith(suffix));
  return { sent, store };
};

const tableRow = (accession) =>
  screen.getByRole("link", { name: accession }).closest("tr");

beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

test("rows appear before genotype records, which then fill in", async () => {
  const records = deferred();
  const { sent } = start("", { "/genotype-records": () => records.promise });

  await screen.findByRole("link", { name: "AGG 1 WHEA" });
  expect(tableRow("AGG 1 WHEA").textContent).toContain("Loading...");
  expect(sent("/genotype-records")).toHaveLength(1);
  expect(sent("/genotype-records")[0].body.accessions).toEqual(
    rows.slice(0, 50).map((row) => row.accessionNumber),
  );

  await act(async () =>
    records.resolve(recordsFor(["AGG 1 WHEA"])),
  );
  await waitFor(() =>
    expect(tableRow("AGG 1 WHEA").textContent).toContain("S-AGG 1 WHEA"),
  );
  expect(tableRow("AGG 1 WHEA").textContent).toContain("Completed");
  expect(tableRow("AGG 2 WHEA").textContent).toContain("TBC");
});

test("More Results adds the next rows, fetches only their records, and ends", async () => {
  const { sent } = start();

  fireEvent.click(await screen.findByText("More Results (2)"));
  fireEvent.click(await screen.findByText("More Results (1)"));
  await screen.findByRole("link", { name: "AGG 120 WHEA" });

  expect(screen.queryByText(/More Results/)).toBeNull();
  expect(screen.getAllByRole("link", { name: /^AGG/ })).toHaveLength(120);
  await waitFor(() =>
    expect(
      sent("/genotype-records").map((r) => r.body.accessions.length),
    ).toEqual([50, 50, 20]),
  );
});

test("More Results after Reset stays inside the reset search", async () => {
  const { sent } = start();
  await screen.findByRole("link", { name: "AGG 1 WHEA" });

  fireEvent.click(screen.getByText("Reset Filter"));
  await waitFor(() => expect(sent("/accession/query")).toHaveLength(2));
  fireEvent.click(await screen.findByText("More Results (2)"));

  await waitFor(() => expect(sent("/accession/query")).toHaveLength(3));
  expect(sent("/accession/query")[2].params.get("f")).toBe("code");
});

test("every Reset clears ticked rows, before the genotype tab is ever opened", async () => {
  const { sent, store } = start();

  for (let reset = 1; reset <= 2; reset++) {
    await screen.findByRole("link", { name: "AGG 1 WHEA" });
    fireEvent.click(
      tableRow("AGG 1 WHEA").querySelector("input[type=checkbox]"),
    );
    await waitFor(() =>
      expect(store.getState().passport.checkedAccessions).toEqual({
        "AGG 1 WHEA": true,
      }),
    );
    fireEvent.click(screen.getByText("Reset Filter"));
    await waitFor(() =>
      expect(sent("/accession/query")).toHaveLength(1 + reset),
    );
    await waitFor(() =>
      expect(store.getState().passport.checkedAccessions).toEqual({}),
    );
  }
});

test.each([
  ["?filterMode=GenotypeId Filter&genotypeIds=S1,S2", "AGG 7 WHEA"],
  ["?filterMode=PreferredAlias Filter&preferredAliases=P1", "AGG 8 WHEA"],
])("deep link %s searches the mapped accessions", async (search, accession) => {
  const { sent } = start(search);
  await screen.findByRole("link", { name: "AGG 1 WHEA" });

  [...sent("/accession/query"), ...sent("/overview")].forEach(({ body }) =>
    expect(body).toEqual({ _text: " ", accessionNumbers: [accession] }),
  );
});

describe("genotype tab", () => {
  const openWithFirstRowTicked = async (overrides) => {
    const app = start("", overrides);
    await screen.findByRole("link", { name: "AGG 1 WHEA" });
    fireEvent.click(
      tableRow("AGG 1 WHEA").querySelector("input[type=checkbox]"),
    );
    fireEvent.click(screen.getByRole("tab", { name: "Genotype Data" }));
    await screen.findByText("Lookup Data");
    return app;
  };

  test("shows the server once the ticked row's records arrive", async () => {
    const records = deferred();
    await openWithFirstRowTicked({ "/genotype-records": () => records.promise });
    expect(screen.queryByText("gigwa.example")).toBeNull();

    await act(async () => records.resolve(recordsFor(["AGG 1 WHEA"])));

    await screen.findByText("gigwa.example");
  });

  test("Lookup Data waits for records instead of reporting no server", async () => {
    const alert = jest.spyOn(window, "alert").mockImplementation(() => {});
    const records = deferred();
    const { sent } = await openWithFirstRowTicked({
      "/genotype-records": () => records.promise,
      "/generateGigwaToken": () => ({ gigwaSessionId: "session" }),
    });

    fireEvent.click(screen.getByText("Lookup Data"));
    await act(async () => records.resolve(recordsFor(["AGG 1 WHEA"])));

    await waitFor(() => expect(sent("/generateGigwaToken")).toHaveLength(1));
    expect(sent("/generateGigwaToken")[0].body.selectedGigwaServer).toBe(
      SERVER,
    );
    expect(alert).not.toHaveBeenCalledWith("No valid Gigwa servers available.");
  });

  test("keeps its state while another tab is shown", async () => {
    await openWithFirstRowTicked();
    const handle = screen.getByRole("separator", { name: /Resize filters/ });
    fireEvent.keyDown(handle, { key: "Home" });
    expect(handle.getAttribute("aria-valuenow")).toBe("260");

    fireEvent.click(screen.getByRole("tab", { name: "Passport Data" }));
    fireEvent.click(screen.getByRole("tab", { name: "Genotype Data" }));

    expect(
      screen
        .getByRole("separator", { name: /Resize filters/ })
        .getAttribute("aria-valuenow"),
    ).toBe("260");
  });
});
