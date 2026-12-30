import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Provider } from "react-redux";
import { genesysApi, genolinkInternalApi } from "../src/api/clients";
import GenotypeExplorer from "../src/components/genotype/GenotypeExplorer";
import GenolinkGigwaApi from "../src/api/GenolinkGigwaApi";
import store from "../src/redux/store";
import {
  setCheckedAccessions,
  setSearchResults,
} from "../src/redux/passport/passportActions";
import * as genotypeActions from "../src/redux/genotype/genotypeActions";

const urlOf = (server) => `https://${server}.example`;
const samplesOf = (server) => [`${server}-sample1`, `${server}-sample2`];
const callOf = (sample, variant) => `${sample}@${variant}`;

/**
 * Searches genotypes on the given servers, in order. `totals` maps each server
 * to its number of variants; servers reply with calls naming their own sample
 * and variant, so a misplaced call is recognisable.
 */
const search = async (totals) => {
  const servers = Object.keys(totals);
  const accessionOf = (server) => `ACC ${server}`;

  jest
    .spyOn(genolinkInternalApi, "fetchGenotypeRecords")
    .mockImplementation(async (accessions) =>
      accessions.map((Accession) => ({
        Accession,
        Status: "Completed",
        Sample: "S",
        ServerUrl: urlOf(Accession.replace("ACC ", "")),
      })),
    );
  jest
    .spyOn(GenolinkGigwaApi.prototype, "ensureAuthenticated")
    .mockImplementation(() => {});
  const post = jest
    .spyOn(GenolinkGigwaApi.prototype, "post")
    .mockImplementation(async (endpoint, body) => {
      const server = servers.find(
        (name) => urlOf(name) === body.selectedGigwaServer,
      );
      if (endpoint.endsWith("/search/variants")) {
        return {
          result: {
            data: body.variantDbIds.map((variantDbId) => ({
              variantDbId,
              referenceName: "chr1A",
              start: 1,
              referenceBases: "A",
              alternateBases: ["C"],
            })),
          },
        };
      }
      const { page, pageSize } = body.pagination[0];
      const variants = Array.from(
        { length: totals[server] },
        (_, i) => `${server}-v${i}`,
      ).slice(page * pageSize, (page + 1) * pageSize);
      return {
        result: {
          variantDbIds: variants.map((variant) => `db§${variant}`),
          pagination: [
            { dimension: "VARIANTS", totalCount: totals[server] },
            { dimension: "CALLSETS", totalCount: 2 },
          ],
          dataMatrices: [
            {
              dataMatrix: variants.map((variant) =>
                samplesOf(server).map((sample) => callOf(sample, variant)),
              ),
            },
          ],
        },
      };
    });

  await act(async () => {
    store.dispatch(genotypeActions.resetGenotype());
    store.dispatch(
      setSearchResults(
        servers.map((s) => ({ accessionNumber: accessionOf(s) })),
      ),
    );
    store.dispatch(
      setCheckedAccessions(
        Object.fromEntries(servers.map((s) => [accessionOf(s), true])),
      ),
    );
    await genesysApi.genotypeRecords.ensure(servers.map(accessionOf));
  });
  render(
    <Provider store={store}>
      <GenotypeExplorer />
    </Provider>,
  );
  const perServer = (value) => servers.map((s) => [value(s)]);
  await act(async () => {
    store.dispatch(genotypeActions.setIsGenomeSearchSubmit(true));
    store.dispatch(genotypeActions.setDatasets(perServer((s) => `${s}-set`)));
    store.dispatch(
      genotypeActions.setSelectedDataset(perServer((s) => `${s}-set`)),
    );
    store.dispatch(
      genotypeActions.setSelectedVariantSetDbId(perServer((s) => `${s}-set`)),
    );
    store.dispatch(genotypeActions.setCallSetDbIds(servers.map(samplesOf)));
    store.dispatch(genotypeActions.setCompleteNames(servers.map(samplesOf)));
    store.dispatch(
      genotypeActions.setSelectedCallSetDetails(
        perServer((s) => ({ studyDbId: `${s}-study` })),
      ),
    );
  });
  fireEvent.click(screen.getByText("Search Genotype"));
  return { post };
};

/** Waits for the page, then returns its rows as { number, variant, calls }. */
const readPage = async (page) => {
  await screen.findByRole("table");
  await waitFor(() =>
    expect(store.getState().genotype.genotypeCurrentPage).toBe(page),
  );
  const [header, ...rows] = within(
    await screen.findByRole("table"),
  ).getAllByRole("row");
  const titles = [...header.cells].map((cell) => cell.textContent);
  return rows.map((row) => {
    const cells = [...row.cells].map((cell) => cell.textContent);
    return {
      number: Number(cells[0]),
      variant: cells[3],
      calls: Object.fromEntries(titles.slice(6).map((t, i) => [t, cells[i + 6]])),
    };
  });
};

const expectCallsUnderTheirOwnSamples = (rows, serversShown) => {
  const samples = serversShown.flatMap(samplesOf);
  rows.forEach(({ variant, calls }) => {
    expect(calls).toEqual(
      Object.fromEntries(
        samples.map((sample) => [
          sample,
          sample.split("-")[0] === variant.split("-")[0]
            ? callOf(sample, variant)
            : ".",
        ]),
      ),
    );
  });
};

const goTo = async (label, page) => {
  fireEvent.click(screen.getByText(label));
  await waitFor(() =>
    expect(store.getState().genotype.genotypeCurrentPage).toBe(page),
  );
};

const lastPageNumber = () =>
  Math.max(
    ...screen
      .getAllByRole("button")
      .map((button) => Number(button.textContent))
      .filter(Boolean),
  );

afterEach(() => jest.restoreAllMocks());

test.each([
  ["shorter server first", { a: 30, b: 130 }, "b"],
  ["shorter server last", { b: 130, a: 30 }, "b"],
])("unequal page counts, %s", async (_, totals, longer) => {
  await search(totals);

  const first = await readPage(1);
  expect(first).toHaveLength(130);
  expectCallsUnderTheirOwnSamples(first, Object.keys(totals));
  expect(lastPageNumber()).toBe(2);

  await goTo("Next", 2);
  const second = await readPage(2);
  expect(second.map((row) => row.variant)).toEqual(
    Array.from({ length: 30 }, (_, i) => `${longer}-v${100 + i}`),
  );
  expect(second[0].number).toBe(131);
  expectCallsUnderTheirOwnSamples(second, [longer]);
  expect(lastPageNumber()).toBe(2);
});

test.each([
  ["first", { a: 0, b: 130 }],
  ["last", { b: 130, a: 0 }],
])("a server without variants, listed %s", async (_, totals) => {
  await search(totals);

  const first = await readPage(1);
  expect(first).toHaveLength(100);
  expectCallsUnderTheirOwnSamples(first, ["b"]);
  expect(lastPageNumber()).toBe(2);

  await goTo("Last", 2);
  expectCallsUnderTheirOwnSamples(await readPage(2), ["b"]);
});

test("three servers, the middle one finishing first", async () => {
  await search({ a: 250, b: 10, c: 150 });
  await readPage(1);

  await goTo("Next", 2);
  const second = await readPage(2);
  expect(second).toHaveLength(150);
  expectCallsUnderTheirOwnSamples(second, ["a", "c"]);
  expect(lastPageNumber()).toBe(3);

  await goTo("Next", 3);
  const third = await readPage(3);
  expect(third).toHaveLength(50);
  expect(third[0].number).toBe(100 + 10 + 100 + 150 + 1);
  expectCallsUnderTheirOwnSamples(third, ["a"]);
  expect(lastPageNumber()).toBe(3);

  await goTo("First", 1);
  expectCallsUnderTheirOwnSamples(await readPage(1), ["a", "b", "c"]);
});

test("a single server", async () => {
  const { post } = await search({ a: 130 });

  const first = await readPage(1);
  expect(first).toHaveLength(100);
  expectCallsUnderTheirOwnSamples(first, ["a"]);
  await goTo("Next", 2);
  const second = await readPage(2);
  expect(second).toHaveLength(30);
  expect(second[0].number).toBe(101);
  expectCallsUnderTheirOwnSamples(second, ["a"]);
  // Per page, one allele request and one variant request.
  expect(post).toHaveBeenCalledTimes(4);
});

test("no variants on any server shows the empty message", async () => {
  const { post } = await search({ a: 0, b: 0 });

  await screen.findByText("No genotype data found.");
  expect(screen.queryByRole("table")).toBeNull();
  expect(post).toHaveBeenCalledTimes(2);
});

test("VCF export sends the chosen server's own samples on a later page", async () => {
  const exportVcf = jest
    .spyOn(GenolinkGigwaApi.prototype, "exportGigwaVCF")
    .mockImplementation(async function () {
      return this.selectedGigwaServer;
    });
  await search({ a: 30, b: 130 });
  await readPage(1);
  await goTo("Next", 2);
  await screen.findByRole("table");

  fireEvent.change(screen.getByDisplayValue("Select server"), {
    target: { value: urlOf("b") },
  });
  fireEvent.click(screen.getByText("Export VCF"));

  await waitFor(() => expect(exportVcf).toHaveBeenCalledTimes(1));
  expect(await exportVcf.mock.results[0].value).toBe(urlOf("b"));
  expect(exportVcf.mock.calls[0][0].selectedCallSetDetails).toEqual([
    { studyDbId: "b-study" },
  ]);
});
