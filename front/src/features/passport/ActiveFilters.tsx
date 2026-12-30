import { X } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { formatNumber, plural } from "@/lib/utils";
import { facetLabel, FACETS } from "./facets";
import { useInstituteNames, useSubsets } from "./Facet";
import {
  defaultFilters,
  isListInLink,
  type Filters,
  type RequestBody,
} from "./filters";

const LIST_LABELS = {
  accessions: "Accession numbers",
  genotypeIds: "Genotype IDs",
  preferredAliases: "Preferred aliases",
} as const;

const ALIAS_LABELS = {
  eq: "is",
  sw: "starts with",
  contains: "contains",
} as const;

const dateRange = (from: string, to: string) =>
  from && to ? `${from} to ${to}` : from ? `from ${from}` : `up to ${to}`;

export function ActiveFilters({
  filters,
  body,
  listMatches,
  onChange,
}: {
  filters: Filters;
  body: RequestBody;
  listMatches: number | undefined;
  onChange: (next: Filters) => void;
}) {
  const { facets, list } = filters;
  const subsets = useSubsets(body, facets.subset.length > 0).data;
  const donorNames = useInstituteNames(facets.donor, facets.donor.length > 0);
  const labelFor = (value: string, id: string) => {
    if (id === "subset") {
      return subsets?.find(({ uuid }) => uuid === value)?.title ?? "Loading...";
    }
    return (id === "donor" && donorNames?.[value]) || value;
  };

  const items: {
    label: string;
    value: string;
    note?: string;
    without: Partial<Filters>;
  }[] = [];

  if (list) {
    const found =
      list.kind !== "accessions" && listMatches !== undefined
        ? `, matching ${plural(listMatches, "accession")}`
        : "";
    items.push({
      label: LIST_LABELS[list.kind],
      value:
        list.values.length <= 3
          ? list.values.join(", ") + found
          : `${formatNumber(list.values.length)} pasted${found}`,
      note: isListInLink(list) ? undefined : "Not included when you share the link",
      without: { list: null },
    });
  }
  if (filters.text) {
    items.push({ label: "Text", value: filters.text, without: { text: "" } });
  }
  if (filters.alias) {
    items.push({
      label: `Name ${ALIAS_LABELS[filters.aliasMode]}`,
      value: filters.alias,
      without: { alias: "" },
    });
  }
  if (filters.genotyped) {
    items.push({
      label: "Genotype data",
      value: "Has data",
      without: { genotyped: false },
    });
  }
  [...FACETS, { id: "subset" as const, label: "Subset" }].forEach((facet) => {
    const values = facets[facet.id];
    if (values.length === 0) return;
    items.push({
      label: facet.label,
      value: values
        .map((value) =>
          "field" in facet && !facet.institutes
            ? facetLabel(facet, value)
            : labelFor(value, facet.id),
        )
        .join(", "),
      without: { facets: { ...facets, [facet.id]: [] } },
    });
  });
  if (filters.historic !== "exclude") {
    items.push({
      label: "Historical accessions",
      value: filters.historic === "only" ? "Only these" : "Included",
      without: { historic: "exclude" },
    });
  }
  if (filters.acquiredFrom || filters.acquiredTo) {
    items.push({
      label: "Acquired",
      value: dateRange(filters.acquiredFrom, filters.acquiredTo),
      without: { acquiredFrom: "", acquiredTo: "" },
    });
  }
  if (filters.createdFrom || filters.createdTo) {
    items.push({
      label: "Added to Genesys",
      value: dateRange(filters.createdFrom, filters.createdTo),
      without: { createdFrom: "", createdTo: "" },
    });
  }

  if (items.length === 0) return null;
  return (
    <section className="border-b py-3.5" aria-label="Active filters">
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-semibold">Active filters</h3>
        <LinkButton onClick={() => onChange(defaultFilters())}>Reset</LinkButton>
      </div>
      <ul className="mt-1">
        {items.map(({ label, value, note, without }) => (
          <li key={label} className="flex items-start gap-2 py-1 text-[13.5px]">
            <span className="min-w-0 flex-1 wrap-anywhere">
              <span className="text-muted-foreground">{label}:</span> {value}
              {note && (
                <span className="block text-[12.5px] text-muted-foreground">
                  {note}
                </span>
              )}
            </span>
            <button
              type="button"
              aria-label={`Remove ${label} filter`}
              onClick={() => onChange({ ...filters, ...without })}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
