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
  const axios = require("axios").default ?? require("axios");
  const { App } = require("../src/app/App");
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
    "/overview": () => ({
      suggestions: {
        "crop.shortName": {
          terms: [
            { term: "wheat", count: 120 },
            { term: "barley", count: 7 },
          ],
        },
      },
      overview: {},
    }),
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

  jest.spyOn(axios, "post").mockImplementation(async (endpoint, body) => {
    const url = new URL(endpoint, "http://localhost");
    requests.push({ path: url.pathname, params: url.searchParams, body });
    const key = Object.keys(replies).find((k) => url.pathname.endsWith(k));
    return { data: key ? await replies[key](url.searchParams, body) : {} };
  });

  testingLibrary.render(<App />);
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

const tick = (accession) =>
  fireEvent.click(screen.getByRole("checkbox", { name: `Select ${accession}` }));
const selectionBar = () =>
  screen.getByRole("region", { name: "Selection" }).textContent;
const button = (name) => screen.findByRole("button", { name });

test("Load more adds the next rows, fetches only their records, and ends", async () => {
  const { sent } = start();

  fireEvent.click(await button("Load more"));
  await screen.findByRole("link", { name: "AGG 100 WHEA" });
  fireEvent.click(await button("Load more"));
  await screen.findByRole("link", { name: "AGG 120 WHEA" });

  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  expect(screen.getAllByRole("link", { name: /^AGG/ })).toHaveLength(120);
  await waitFor(() =>
    expect(
      sent("/genotype-records").map((r) => r.body.accessions.length),
    ).toEqual([50, 50, 20]),
  );
  // Later pages name the first page's search instead of repeating it.
  const pages = sent("/accession/query");
  expect(pages.map((r) => r.params.get("f"))).toEqual([null, "code", "code"]);
  expect(pages[1].body).toEqual({});
});

test("ticking a filter searches at once, and going back needs no request", async () => {
  const { sent } = start();
  await screen.findByRole("link", { name: "AGG 1 WHEA" });

  fireEvent.click(screen.getByRole("checkbox", { name: /^wheat/ }));
  await waitFor(() => expect(sent("/accession/query")).toHaveLength(2));
  [...sent("/accession/query"), ...sent("/overview")]
    .filter(({ body }) => body.crop)
    .forEach(({ body }) => expect(body.crop).toEqual(["wheat"]));
  expect(window.location.search).toBe("?crop=wheat");

  await waitFor(() =>
    expect(
      screen.getByRole("region", { name: "Accession results" }).ariaBusy ??
        screen
          .getByRole("region", { name: "Accession results" })
          .getAttribute("aria-busy"),
    ).toBe("false"),
  );
  fireEvent.click(screen.getByRole("button", { name: /Remove Crop.* filter/ }));
  await waitFor(() => expect(window.location.search).toBe(""));
  expect(sent("/accession/query")).toHaveLength(2);
  expect(sent("/overview")).toHaveLength(2);
});

test("the genotype filter is sent with the rows and the counts", async () => {
  const { sent } = start();
  await screen.findByRole("link", { name: "AGG 1 WHEA" });

  fireEvent.click(screen.getByRole("checkbox", { name: "Has genotype data" }));

  await waitFor(() => expect(sent("/overview")).toHaveLength(2));
  ["/accession/query", "/overview"].forEach((path) =>
    expect(sent(path).map((r) => r.params.get("genotyped"))).toEqual([
      null,
      "1",
    ]),
  );
});

test("the selection survives a filter change and can be cleared and restored", async () => {
  const { store } = start();
  await screen.findByRole("link", { name: "AGG 1 WHEA" });
  tick("AGG 1 WHEA");
  tick("AGG 3 WHEA");

  fireEvent.click(screen.getByRole("checkbox", { name: /^wheat/ }));
  await waitFor(() => expect(window.location.search).toBe("?crop=wheat"));
  expect(selectionBar()).toContain("2 of 1,000 selected");
  expect(store.getState().passport.checkedAccessions).toEqual({
    "AGG 1 WHEA": true,
    "AGG 3 WHEA": true,
  });

  fireEvent.click(await button("Clear selection"));
  expect(store.getState().passport.checkedAccessions).toEqual({});
  fireEvent.click(await button("Undo"));
  await waitFor(() => expect(selectionBar()).toContain("2 of 1,000 selected"));
});

test("Select all matching includes rows that are not loaded yet", async () => {
  const { sent } = start();
  fireEvent.click(await button("Select all 120 matching"));

  await waitFor(() =>
    expect(selectionBar()).toContain("120 of 1,000 selected"),
  );
  expect(sent("/accession/query")).toHaveLength(2);
});

test("a search too large for one genotype lookup cannot be selected whole", async () => {
  start("", {
    "/accession/query": () => ({
      content: rows.slice(0, 50),
      totalElements: 1001,
      filterCode: "code",
    }),
  });
  await screen.findByText("Narrow to 1,000 to select all");
  expect(screen.queryByRole("button", { name: /matching/ })).toBeNull();
});

test("a pasted accession list searches exactly those accessions", async () => {
  const { sent } = start("?crop=wheat");
  await screen.findByRole("link", { name: "AGG 1 WHEA" });
  fireEvent.click(await button("Paste a list"));
  fireEvent.change(screen.getByRole("textbox", { name: "List" }), {
    target: { value: "agg 1 whea, AGG 2 WHEA" },
  });
  fireEvent.click(await button("Search 2 items"));

  await waitFor(() => expect(sent("/accession/query")).toHaveLength(2));
  expect(sent("/accession/query")[1].body).toEqual({
    _text: " ",
    accessionNumbers: ["AGG 1 WHEA", "AGG 2 WHEA"],
    historic: false,
  });
});

test.each([
  ["?filterMode=GenotypeId Filter&genotypeIds=S1,S2", "AGG 7 WHEA"],
  ["?filterMode=PreferredAlias Filter&preferredAliases=P1", "AGG 8 WHEA"],
])("deep link %s searches the mapped accessions", async (search, accession) => {
  const { sent } = start(search);
  await screen.findByRole("link", { name: "AGG 1 WHEA" });

  expect(sent("/accession/query")).toHaveLength(1);
  [...sent("/accession/query"), ...sent("/overview")].forEach(({ body }) =>
    expect(body).toEqual({
      _text: " ",
      accessionNumbers: [accession],
      historic: false,
    }),
  );
});

test("a failed search offers another try", async () => {
  let failing = true;
  start("", {
    "/accession/query": () => {
      if (failing) throw new Error("offline");
      return { content: rows.slice(0, 1), totalElements: 1, filterCode: "c" };
    },
  });
  const retry = await screen.findByRole(
    "button",
    { name: "Try again" },
    { timeout: 4000 },
  );
  failing = false;
  fireEvent.click(retry);
  await screen.findByRole("link", { name: "AGG 1 WHEA" });
});

describe("genotype tab", () => {
  const openWithFirstRowTicked = async (overrides) => {
    const app = start("", overrides);
    await screen.findByRole("link", { name: "AGG 1 WHEA" });
    tick("AGG 1 WHEA");
    fireEvent.click(await button("Get genotype data"));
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

  test("changing the selection clears the datasets already looked up", async () => {
    const errors = [];
    const onError = (event) => errors.push(event.error);
    window.addEventListener("error", onError);
    await openWithFirstRowTicked({
      "/generateGigwaToken": () => ({ gigwaSessionId: "session" }),
    });
    await screen.findByText("gigwa.example");
    fireEvent.click(screen.getByText("Lookup Data"));
    await screen.findByText("Search Summary");

    fireEvent.click(screen.getByRole("tab", { name: "Passport data" }));
    fireEvent.click(await button("Clear selection"));

    await waitFor(() => expect(screen.queryByText("Search Summary")).toBeNull());
    window.removeEventListener("error", onError);
    expect(errors).toEqual([]);
  });

  test("keeps its state while another tab is shown", async () => {
    await openWithFirstRowTicked();
    const handle = screen.getByRole("separator", { name: /Resize filters/ });
    fireEvent.keyDown(handle, { key: "Home" });
    expect(handle.getAttribute("aria-valuenow")).toBe("260");

    fireEvent.click(screen.getByRole("tab", { name: "Passport data" }));
    fireEvent.click(screen.getByRole("tab", { name: "Genotype data" }));

    expect(
      screen
        .getByRole("separator", { name: /Resize filters/ })
        .getAttribute("aria-valuenow"),
    ).toBe("260");
  });
});
