import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, inputClass } from "@/components/ui/input";
import { ActiveFilters } from "./ActiveFilters";
import { FacetOptions, FacetSection, SubsetOptions } from "./Facet";
import { FACETS } from "./facets";
import type { AliasMode, Filters, Historic, RequestBody } from "./filters";
import { PasteListDialog } from "./PasteListDialog";
import type { PassportSearch } from "./usePassportSearch";

const TYPING_PAUSE_MS = 500;

/** Text that applies itself after a pause in typing, on Enter, or on leaving. */
function DelayedInput({
  value,
  onCommit,
  ...props
}: {
  value: string;
  onCommit: (value: string) => void;
} & Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "ref">) {
  const [draft, setDraft] = useState(value);
  const commit = useRef(onCommit);
  commit.current = onCommit;

  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (draft.trim() === value) return;
    const timer = setTimeout(
      () => commit.current(draft.trim()),
      TYPING_PAUSE_MS,
    );
    return () => clearTimeout(timer);
  }, [draft, value]);

  const commitNow = () => {
    if (draft.trim() !== value) onCommit(draft.trim());
  };
  return (
    <Input
      {...props}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commitNow}
      onKeyDown={(event) => event.key === "Enter" && commitNow()}
    />
  );
}

function DateRange({
  legend,
  from,
  to,
  onChange,
}: {
  legend: string;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-medium">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["From", from, (value: string) => onChange(value, to)],
            ["To", to, (value: string) => onChange(from, value)],
          ] as const
        ).map(([label, value, apply]) => (
          <label key={label} className="text-[12.5px] text-muted-foreground">
            {label}
            <DateInput value={value} onCommit={apply} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A browser reports half-typed years as dates, so wait until it is left. */
function DateInput({
  value,
  onCommit,
}: {
  value: string;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => draft !== value && onCommit(draft);
  return (
    <Input
      type="date"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === "Enter" && commit()}
      className="px-1.5 text-[12.5px] text-foreground"
    />
  );
}

const ALIAS_HINTS: Record<AliasMode, string> = {
  sw: "Separate several with commas.",
  eq: "The whole name must match. Separate several with commas.",
  contains: "One value. Can be slower.",
};

export function FilterRail({
  filters,
  setFilters,
  search,
}: {
  filters: Filters;
  setFilters: (next: Filters) => void;
  search: PassportSearch;
}) {
  const body: RequestBody = search.search.body;
  const [aliasMode, setAliasMode] = useState(filters.aliasMode);
  useEffect(() => setAliasMode(filters.aliasMode), [filters.aliasMode]);

  const set = (patch: Partial<Filters>) => setFilters({ ...filters, ...patch });
  const historicCount = search.overview?.suggestions?.historic?.terms?.find(
    ({ term }) => term === "true",
  )?.count;

  return (
    <>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <DelayedInput
          type="search"
          value={filters.text}
          onCommit={(text) => set({ text })}
          placeholder="Search accessions"
          aria-label="Search accessions"
          aria-describedby="search-tips"
          className="pl-9"
        />
      </div>
      <details id="search-tips" className="mt-1.5 text-[12.5px] text-muted-foreground">
        <summary className="w-fit cursor-pointer">Search tips</summary>
        <ul className="mt-1 space-y-0.5 pl-4">
          <li>Exact phrase: &quot;leaf&quot;</li>
          <li>Either word: leaf | pea</li>
          <li>Start of a word: leaf*</li>
          <li>Grouped: (leaf | pea)</li>
        </ul>
      </details>

      <label className="mt-3 flex items-center gap-2 text-[13.5px] font-medium">
        <Checkbox
          checked={filters.genotyped}
          onCheckedChange={(checked) => set({ genotyped: checked === true })}
        />
        Has genotype data
      </label>
      <div className="mt-2.5 pb-3.5">
        <PasteListDialog
          current={filters.list}
          onApply={setFilters}
          trigger={<LinkButton>Paste a list</LinkButton>}
        />
      </div>

      <div className="border-t">
        <ActiveFilters
          filters={filters}
          body={body}
          listMatches={search.listMatches}
          onChange={setFilters}
        />

        {search.overviewFailed && (
          <p className="border-b py-3.5 text-[13px] text-destructive" role="alert">
            The filter counts could not be loaded.{" "}
            <LinkButton onClick={search.retry}>Try again</LinkButton>
          </p>
        )}

        {FACETS.map((facet) => (
          <FacetSection
            key={facet.id}
            title={facet.label}
            selectedCount={filters.facets[facet.id].length}
            defaultOpen={facet.openAtStart}
          >
            {() => (
              <FacetOptions
                facet={facet}
                overview={search.overview}
                selected={filters.facets[facet.id]}
                onChange={(values) =>
                  set({ facets: { ...filters.facets, [facet.id]: values } })
                }
              />
            )}
          </FacetSection>
        ))}

        <FacetSection
          title="Subset"
          selectedCount={filters.facets.subset.length}
        >
          {() => (
            <SubsetOptions
              body={body}
              selected={filters.facets.subset}
              onChange={(subset) =>
                set({ facets: { ...filters.facets, subset } })
              }
            />
          )}
        </FacetSection>

        <FacetSection title="Name or alias" defaultOpen={Boolean(filters.alias)}>
          {() => (
            <div className="space-y-2">
              <select
                aria-label="How the name matches"
                className={inputClass}
                value={aliasMode}
                onChange={(event) => {
                  const mode = event.target.value as AliasMode;
                  setAliasMode(mode);
                  if (filters.alias) set({ aliasMode: mode });
                }}
              >
                <option value="sw">Starts with</option>
                <option value="eq">Exact match</option>
                <option value="contains">Contains</option>
              </select>
              <DelayedInput
                value={filters.alias}
                onCommit={(alias) => set({ alias, aliasMode })}
                placeholder="OSIRIS, BAXTER"
                aria-label="Name or alias"
                aria-describedby="alias-hint"
              />
              <p id="alias-hint" className="text-[12.5px] text-muted-foreground">
                {ALIAS_HINTS[aliasMode]}
              </p>
            </div>
          )}
        </FacetSection>

        <FacetSection
          title="Dates"
          defaultOpen={Boolean(
            filters.acquiredFrom ||
              filters.acquiredTo ||
              filters.createdFrom ||
              filters.createdTo,
          )}
        >
          {() => (
            <div className="space-y-3">
              <DateRange
                legend="Acquired"
                from={filters.acquiredFrom}
                to={filters.acquiredTo}
                onChange={(acquiredFrom, acquiredTo) =>
                  set({ acquiredFrom, acquiredTo })
                }
              />
              <DateRange
                legend="Added to Genesys"
                from={filters.createdFrom}
                to={filters.createdTo}
                onChange={(createdFrom, createdTo) =>
                  set({ createdFrom, createdTo })
                }
              />
            </div>
          )}
        </FacetSection>

        <FacetSection
          title="Historical accessions"
          defaultOpen={filters.historic !== "exclude"}
        >
          {() => (
            <fieldset className="space-y-1.5">
              <legend className="sr-only">Historical accessions</legend>
              {(
                [
                  ["exclude", "Leave out"],
                  ["include", "Include"],
                  [
                    "only",
                    historicCount === undefined
                      ? "Only historical"
                      : `Only historical (${historicCount.toLocaleString("en-AU")})`,
                  ],
                ] as [Historic, string][]
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-[13.5px]">
                  <input
                    type="radio"
                    name="historic"
                    checked={filters.historic === value}
                    onChange={() => set({ historic: value })}
                    className="size-4 accent-primary"
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
        </FacetSection>
      </div>
    </>
  );
}
