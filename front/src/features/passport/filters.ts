import { defaultInstituteCodes, genotypeFilterDefault } from "@/config/apiConfig";

/**
 * The passport search, as the user set it. Everything except a pasted list is
 * kept in the page address, so a search can be bookmarked and shared.
 */
export const FACET_IDS = [
  "crop",
  "origin",
  "status",
  "genus",
  "genusSpecies",
  "species",
  "donor",
  "institute",
  "storage",
  "available",
  "curation",
  "subset",
] as const;
export type FacetId = (typeof FACET_IDS)[number];

export type AliasMode = "eq" | "sw" | "contains";
export type Historic = "exclude" | "include" | "only";
export type ListKind = "accessions" | "genotypeIds" | "preferredAliases";
export type PastedList = { kind: ListKind; values: string[] };

export type Filters = {
  text: string;
  alias: string;
  aliasMode: AliasMode;
  genotyped: boolean;
  historic: Historic;
  facets: Record<FacetId, string[]>;
  createdFrom: string;
  createdTo: string;
  acquiredFrom: string;
  acquiredTo: string;
  list: PastedList | null;
};

const DATE_KEYS = [
  "createdFrom",
  "createdTo",
  "acquiredFrom",
  "acquiredTo",
] as const;

/** Address value meaning "every institute", as opposed to the default ones. */
const ANY_INSTITUTE = "any";

// Links other sites already use to open Genolink on a list of IDs.
const LINK_LISTS = [
  {
    kind: "genotypeIds",
    param: "genotypeIds",
    filterMode: "GenotypeId Filter",
  },
  {
    kind: "preferredAliases",
    param: "preferredAliases",
    filterMode: "PreferredAlias Filter",
  },
] as const;
const MAX_IDS_IN_LINK = 50;

export const cleanList = (values: string[]) => [
  ...new Set(
    values.map((value) => value.replace(/"/g, "").trim()).filter(Boolean),
  ),
];

/** Splits pasted or uploaded text on commas, semicolons, pipes, tabs and lines. */
export const parseList = (text: string) => cleanList(text.split(/[,;|\t\r\n]+/));

const emptyFacets = () =>
  Object.fromEntries(FACET_IDS.map((id) => [id, [] as string[]])) as Record<
    FacetId,
    string[]
  >;

export const defaultFilters = (): Filters => ({
  text: "",
  alias: "",
  aliasMode: "sw",
  genotyped: genotypeFilterDefault,
  historic: "exclude",
  facets: { ...emptyFacets(), institute: [...defaultInstituteCodes] },
  createdFrom: "",
  createdTo: "",
  acquiredFrom: "",
  acquiredTo: "",
  list: null,
});

/** A list search starts from the list alone, not from the default institutes. */
export const filtersForList = (list: PastedList): Filters => ({
  ...defaultFilters(),
  genotyped: false,
  facets: emptyFacets(),
  list,
});

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

export function parseFilters(
  search: string,
  stateList: PastedList | null = null,
): Filters {
  const params = new URLSearchParams(search);
  const linked = LINK_LISTS.find(
    ({ param, filterMode }) =>
      params.get("filterMode") === filterMode && params.get(param),
  );
  const list: PastedList | null = linked
    ? {
        kind: linked.kind,
        values: cleanList((params.get(linked.param) ?? "").split(",")),
      }
    : stateList;

  const base = list ? filtersForList(list) : defaultFilters();
  // Links made by other sites do not mention the genotype filter.
  if (linked) base.genotyped = genotypeFilterDefault;
  const facets = { ...base.facets };
  FACET_IDS.forEach((id) => {
    if (params.has(id)) facets[id] = cleanList(params.getAll(id));
  });
  if (facets.institute.includes(ANY_INSTITUTE)) facets.institute = [];

  const dates = Object.fromEntries(
    DATE_KEYS.map((key) => {
      const value = params.get(key) ?? "";
      return [key, isDate(value) ? value : ""];
    }),
  ) as Pick<Filters, (typeof DATE_KEYS)[number]>;

  const historic = params.get("historic");
  const aliasMode = params.get("aliasMode");

  return {
    ...base,
    ...dates,
    facets,
    text: params.get("q") ?? "",
    alias: params.get("alias") ?? "",
    aliasMode:
      aliasMode === "eq" || aliasMode === "contains" ? aliasMode : "sw",
    genotyped: params.has("genotyped")
      ? params.get("genotyped") === "1"
      : base.genotyped,
    historic:
      historic === "include" || historic === "only" ? historic : "exclude",
  };
}

const sameValues = (a: string[], b: string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/** Whether the list goes in the address, and so survives being shared. */
export const isListInLink = (list: PastedList) =>
  list.kind !== "accessions" && list.values.length <= MAX_IDS_IN_LINK;

export function serialiseFilters(filters: Filters): string {
  const params = new URLSearchParams();
  const { list } = filters;
  const base = list ? filtersForList(list) : defaultFilters();
  let baseGenotyped = base.genotyped;

  if (list && isListInLink(list)) {
    const link = LINK_LISTS.find(({ kind }) => kind === list.kind)!;
    params.set("filterMode", link.filterMode);
    params.set(link.param, list.values.join(","));
    baseGenotyped = genotypeFilterDefault;
  }
  if (filters.text) params.set("q", filters.text);
  if (filters.alias) {
    params.set("alias", filters.alias);
    params.set("aliasMode", filters.aliasMode);
  }
  if (filters.genotyped !== baseGenotyped) {
    params.set("genotyped", filters.genotyped ? "1" : "0");
  }
  if (filters.historic !== "exclude") params.set("historic", filters.historic);
  FACET_IDS.forEach((id) => {
    const values = filters.facets[id];
    if (sameValues(values, base.facets[id])) return;
    if (values.length === 0) params.set(id, ANY_INSTITUTE);
    values.forEach((value) => params.append(id, value));
  });
  DATE_KEYS.forEach((key) => {
    if (filters[key]) params.set(key, filters[key]);
  });

  return params.toString();
}

/** Genesys reads "|" as OR; a comma outside quotes is what people type for it. */
export const normaliseText = (text: string) =>
  text
    .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" | ");

const aliasValues = (alias: string, mode: AliasMode) => {
  const values = alias
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return mode === "contains" ? values.slice(0, 1) : values;
};

/** Matches nothing: an empty accession list would mean "no restriction". */
const NO_ACCESSION = "__INVALID__";

const range = (from: string, to: string, format: (date: string) => string) =>
  from || to
    ? { ...(from && { ge: format(from) }), ...(to && { le: format(to) }) }
    : undefined;

/**
 * The Genesys filter body.
 *
 * @param listAccessions accession numbers the pasted list stands for
 */
export function toRequestBody(filters: Filters, listAccessions: string[] = []) {
  const { facets } = filters;
  const some = <T>(values: string[], value: T) =>
    values.length > 0 ? value : undefined;
  const taxonomy = {
    ...(facets.genus.length && { genus: facets.genus }),
    ...(facets.genusSpecies.length && { genusSpecies: facets.genusSpecies }),
    ...(facets.species.length && { species: facets.species }),
  };
  const aliases = aliasValues(filters.alias, filters.aliasMode);

  const body = {
    _text: normaliseText(filters.text) || " ",
    aliases: some(aliases, { [filters.aliasMode]: aliases }),
    accessionNumbers: filters.list
      ? listAccessions.length > 0
        ? listAccessions
        : [NO_ACCESSION]
      : undefined,
    institute: some(facets.institute, { code: facets.institute }),
    createdDate: range(
      filters.createdFrom,
      filters.createdTo,
      (date) => `${date}T00:00:00Z`,
    ),
    acquisitionDate: range(filters.acquiredFrom, filters.acquiredTo, (date) =>
      date.replaceAll("-", ""),
    ),
    crop: some(facets.crop, facets.crop),
    taxonomy: Object.keys(taxonomy).length > 0 ? taxonomy : undefined,
    countryOfOrigin: some(facets.origin, { code3: facets.origin }),
    // Genesys leaves historical accessions out unless told otherwise; null
    // asks for both.
    historic: { exclude: false, include: null, only: true }[filters.historic],
    donorCode: some(facets.donor, facets.donor),
    sampStat: some(facets.status, facets.status),
    storage: some(facets.storage, facets.storage),
    available: some(facets.available, facets.available[0]),
    curationType: some(facets.curation, facets.curation),
    subsets: some(facets.subset, facets.subset),
  };

  return Object.fromEntries(
    Object.entries(body).filter(([, value]) => value !== undefined),
  ) as Partial<typeof body>;
}

export type RequestBody = ReturnType<typeof toRequestBody>;
