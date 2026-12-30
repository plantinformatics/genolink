import country2Region from "shared-data/Country2Region.json";
import type { FacetId } from "./filters";
import { germplasmStorageMapping, sampStatMapping } from "./codes";

export type FacetOption = { value: string; label: string; count: number };

export type FacetDefinition = {
  id: FacetId;
  label: string;
  /** Where the overview response lists this filter's values. */
  field: string;
  openAtStart?: boolean;
  /** Only one value can be sent. */
  single?: boolean;
  /** Codes that imply others, shown nested and in code order. */
  children?: Record<string, string[]>;
  /** The values are institute codes, whose names are looked up. */
  institutes?: boolean;
  format?: (value: string) => string;
};

// Codes Genesys still uses for countries that no longer exist.
const FORMER_COUNTRIES: Record<string, string> = {
  SUN: "Soviet Union",
  YUG: "Yugoslavia",
  CSK: "Czechoslovakia",
  DDR: "East Germany",
  SCG: "Serbia and Montenegro",
};
const countryNames = new Map(
  country2Region.map((country) => [country["alpha-3"], country.name]),
);
const countryName = (code: string) =>
  countryNames.get(code) ?? FORMER_COUNTRIES[code] ?? code;

const named = (names: Record<string, string>) => (value: string) =>
  names[value] ?? value;

export const FACETS: FacetDefinition[] = [
  {
    id: "crop",
    label: "Crop",
    field: "crop.shortName",
    openAtStart: true,
  },
  {
    id: "origin",
    label: "Origin",
    field: "countryOfOrigin.code3",
    openAtStart: true,
    format: countryName,
  },
  {
    id: "status",
    label: "Biological status",
    field: "sampStat",
    openAtStart: true,
    format: named(sampStatMapping),
    children: {
      100: ["110", "120", "130"],
      400: [
        "410", "411", "412", "413", "414", "415", "416",
        "420", "421", "422", "423",
      ],
      410: ["411", "412", "413", "414", "415", "416"],
      420: ["421", "422", "423"],
    },
  },
  { id: "genus", label: "Genus", field: "taxonomy.genus" },
  {
    id: "genusSpecies",
    label: "Genus and species",
    field: "taxonomy.genusSpecies",
  },
  { id: "species", label: "Species", field: "taxonomy.species" },
  { id: "donor", label: "Donor", field: "donorCode", institutes: true },
  {
    id: "institute",
    label: "Holding institute",
    field: "institute.code",
    institutes: true,
  },
  {
    id: "storage",
    label: "Germplasm storage",
    field: "storage",
    format: named(germplasmStorageMapping),
    children: { 10: ["11", "12", "13"] },
  },
  {
    id: "available",
    label: "Available for distribution",
    field: "available",
    single: true,
    format: named({ true: "Yes", false: "No" }),
  },
  {
    id: "curation",
    label: "Curation type",
    field: "curationType",
    format: (value) =>
      value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " "),
  },
];

export const facetById = new Map(FACETS.map((facet) => [facet.id, facet]));

export const facetLabel = (facet: FacetDefinition, value: string) =>
  facet.format?.(value) ?? value;

type Terms = { terms?: { term: string; count: number }[]; other?: number };
export type Overview = {
  accessionCount?: number;
  suggestions?: Record<string, Terms>;
  overview?: Record<string, Terms>;
};

// 101 is a code Genesys returns that has no published meaning.
const HIDDEN_CODES = new Set(["101"]);

/** The filter's values with counts, always including those already ticked. */
export function facetOptions(
  facet: FacetDefinition,
  overview: Overview | undefined,
  selected: string[],
): FacetOption[] {
  const terms =
    (facet.field === "donorCode"
      ? overview?.overview?.[facet.field]
      : overview?.suggestions?.[facet.field]
    )?.terms ?? [];
  const counts = new Map<string, number>();
  terms.forEach(({ term, count }) => {
    if (!counts.has(term) && !HIDDEN_CODES.has(term)) counts.set(term, count);
  });
  selected.forEach((value) => {
    if (!counts.has(value)) counts.set(value, 0);
  });

  const options = [...counts].map(([value, count]) => ({
    value,
    count,
    label: facetLabel(facet, value),
  }));
  return facet.children
    ? options.sort((a, b) => Number(a.value) - Number(b.value))
    : options;
}

/** Ticking a general code also ticks the more specific codes under it. */
export function toggleFacetValue(
  facet: FacetDefinition,
  selected: string[],
  value: string,
  checked: boolean,
): string[] {
  if (facet.single) return checked ? [value] : [];
  const affected = [value, ...(facet.children?.[value] ?? [])];
  return checked
    ? [...new Set([...selected, ...affected])]
    : selected.filter((item) => !affected.includes(item));
}

/** How many more general codes contain this one. */
export const facetDepth = (facet: FacetDefinition, value: string) =>
  Object.values(facet.children ?? {}).filter((codes) => codes.includes(value))
    .length;
