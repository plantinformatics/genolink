import {
  defaultFilters,
  filtersForList,
  normaliseText,
  parseFilters,
  parseList,
  serialiseFilters,
  toRequestBody,
  type Filters,
} from "../src/features/passport/filters";
import {
  facetById,
  facetOptions,
  toggleFacetValue,
} from "../src/features/passport/facets";

const filters = (changes: Partial<Filters> = {}): Filters => ({
  ...defaultFilters(),
  ...changes,
});
const facets = (changes: Partial<Filters["facets"]>) => ({
  ...defaultFilters().facets,
  ...changes,
});

test("the default search has a clean address and asks for the default institute", () => {
  expect(serialiseFilters(defaultFilters())).toBe("");
  expect(parseFilters("")).toEqual(defaultFilters());
  expect(toRequestBody(defaultFilters())).toEqual({
    _text: " ",
    institute: { code: ["AUS165"] },
    historic: false,
  });
});

test.each<[string, Filters]>([
  ["text", filters({ text: '"a, b", c & d' })],
  ["alias", filters({ alias: "OSIRIS", aliasMode: "contains" })],
  ["genotyped", filters({ genotyped: true })],
  ["historic", filters({ historic: "only" })],
  ["facets", filters({ facets: facets({ crop: ["wheat", "barley"] }) })],
  ["every institute", filters({ facets: facets({ institute: [] }) })],
  ["other institutes", filters({ facets: facets({ institute: ["X", "Y"] }) })],
  ["dates", filters({ createdFrom: "2020-01-02", acquiredTo: "1999-12-31" })],
  ["genotype IDs", filtersForList({ kind: "genotypeIds", values: ["S1", "S2"] })],
  [
    "aliases with a filter",
    {
      ...filtersForList({ kind: "preferredAliases", values: ["P1"] }),
      genotyped: true,
    },
  ],
])("the address keeps %s", (_, value) => {
  expect(parseFilters(serialiseFilters(value))).toEqual(value);
});

test("accession lists and long lists stay out of the address", () => {
  const long = Array.from({ length: 51 }, (_, i) => `S${i}`);
  expect(
    serialiseFilters(filtersForList({ kind: "accessions", values: ["A 1"] })),
  ).toBe("");
  expect(
    serialiseFilters(filtersForList({ kind: "genotypeIds", values: long })),
  ).toBe("");
});

test("invalid values in an address are ignored", () => {
  expect(
    parseFilters("?createdFrom=yesterday&historic=maybe&aliasMode=zz"),
  ).toEqual(defaultFilters());
});

test("a pasted list is split, trimmed and unquoted without repeats", () => {
  expect(parseList('"AGG 1 WHEA", AGG 2 WHEA;\r\nAGG 1 WHEA|\tX\n\n')).toEqual([
    "AGG 1 WHEA",
    "AGG 2 WHEA",
    "X",
  ]);
});

test("commas in the search text mean OR, except inside quotes", () => {
  expect(normaliseText('wheat, "a, b" ,, barley')).toBe('wheat | "a, b" | barley');
});

test("every filter reaches the request body", () => {
  const body = toRequestBody(
    filters({
      text: "x",
      alias: "A, B",
      aliasMode: "eq",
      historic: "include",
      createdFrom: "2020-01-02",
      acquiredFrom: "1990-01-01",
      acquiredTo: "1999-12-31",
      facets: {
        crop: ["wheat"],
        origin: ["AFG"],
        status: ["300"],
        genus: ["Triticum"],
        genusSpecies: ["Triticum aestivum"],
        species: ["aestivum"],
        donor: ["D"],
        institute: ["AUS165"],
        storage: ["13"],
        available: ["true"],
        curation: ["FULL"],
        subset: ["uuid"],
      },
    }),
  );
  expect(body).toEqual({
    _text: "x",
    aliases: { eq: ["A", "B"] },
    institute: { code: ["AUS165"] },
    createdDate: { ge: "2020-01-02T00:00:00Z" },
    acquisitionDate: { ge: "19900101", le: "19991231" },
    crop: ["wheat"],
    taxonomy: {
      genus: ["Triticum"],
      genusSpecies: ["Triticum aestivum"],
      species: ["aestivum"],
    },
    countryOfOrigin: { code3: ["AFG"] },
    historic: null,
    donorCode: ["D"],
    sampStat: ["300"],
    storage: ["13"],
    available: "true",
    curationType: ["FULL"],
    subsets: ["uuid"],
  });
});

test("a list nothing matches returns nothing, not everything", () => {
  const list = filtersForList({ kind: "genotypeIds", values: ["unknown"] });
  expect(toRequestBody(list, []).accessionNumbers).toEqual(["__INVALID__"]);
});

test("ticked values stay listed when the search no longer returns them", () => {
  const overview = {
    suggestions: {
      "crop.shortName": { terms: [{ term: "wheat", count: 3 }] },
    },
  };
  expect(facetOptions(facetById.get("crop")!, overview, ["pea"])).toEqual([
    { value: "wheat", label: "wheat", count: 3 },
    { value: "pea", label: "pea", count: 0 },
  ]);
});

test("a general status code brings its specific codes along", () => {
  const status = facetById.get("status")!;
  const ticked = toggleFacetValue(status, ["300"], "420", true);
  expect(ticked).toEqual(["300", "420", "421", "422", "423"]);
  expect(toggleFacetValue(status, ticked, "420", false)).toEqual(["300"]);
});
