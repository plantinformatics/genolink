import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn, formatNumber } from "@/lib/utils";
import { fetchInstituteNames, fetchSubsets } from "./api";
import {
  facetDepth,
  facetOptions,
  toggleFacetValue,
  type FacetDefinition,
  type FacetOption,
  type Overview,
} from "./facets";
import type { RequestBody } from "./filters";

const SHOWN_AT_FIRST = 6;
const SEARCHABLE_FROM = 12;

export function FacetSection({
  title,
  selectedCount = 0,
  defaultOpen = false,
  children,
}: {
  title: string;
  selectedCount?: number;
  defaultOpen?: boolean;
  /** Rendered only while open, so closed sections request nothing. */
  children: () => React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b py-3.5 last:border-0">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-2 text-left text-[13.5px] font-semibold"
        >
          {title}
          {selectedCount > 0 && (
            <span className="font-medium text-link">
              {selectedCount} selected
            </span>
          )}
          <ChevronDown
            className={cn(
              "ml-auto size-4 text-muted-foreground transition-transform",
              !open && "-rotate-90",
            )}
            aria-hidden
          />
        </button>
      </h3>
      {open && <div className="mt-2">{children()}</div>}
    </section>
  );
}

function OptionList({
  title,
  options,
  selected,
  onToggle,
  depth,
}: {
  title: string;
  options: (Omit<FacetOption, "count"> & { count?: number })[];
  selected: string[];
  onToggle: (value: string, checked: boolean) => void;
  depth?: (value: string) => number;
}) {
  const [showAll, setShowAll] = useState(false);
  const [find, setFind] = useState("");

  if (options.length === 0) {
    return (
      <p className="text-[13px] text-muted-foreground">Nothing to filter by</p>
    );
  }

  const term = find.trim().toLowerCase();
  const shown = options.filter((option, index) =>
    term
      ? `${option.label} ${option.value}`.toLowerCase().includes(term)
      : showAll || index < SHOWN_AT_FIRST || selected.includes(option.value),
  );
  const largest = Math.max(1, ...options.map(({ count }) => count ?? 0));

  return (
    <>
      {showAll && options.length >= SEARCHABLE_FROM && (
        <Input
          type="search"
          value={find}
          onChange={(event) => setFind(event.target.value)}
          placeholder="Find"
          aria-label={`Find in ${title}`}
          className="mb-1.5"
        />
      )}
      <ul className={cn(showAll && "-mx-2 max-h-80 overflow-y-auto px-2")}>
        {shown.map(({ value, label, count }) => {
          const checked = selected.includes(value);
          return (
            <li key={value}>
              <label
                className="relative -mx-2 flex items-start gap-2 rounded-md px-2 pb-[7px] pt-1.5 text-[13.5px] leading-tight hover:bg-muted"
                style={
                  depth && { paddingLeft: `${8 + depth(value) * 16}px` }
                }
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(next) => onToggle(value, next === true)}
                />
                <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
                {count !== undefined && (
                  <>
                    <span className="tabular-nums text-muted-foreground">
                      {formatNumber(count)}
                    </span>
                    <span
                      className="absolute inset-x-2 bottom-0 ml-6 h-0.5 rounded-full bg-border"
                      aria-hidden
                    >
                      <span
                        className="block h-full rounded-full bg-brand"
                        style={{ width: `${(count / largest) * 100}%` }}
                      />
                    </span>
                  </>
                )}
              </label>
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className="py-1.5 text-muted-foreground">Nothing found</li>
        )}
      </ul>
      {options.length > SHOWN_AT_FIRST && (
        <LinkButton
          className="mt-1.5"
          onClick={() => {
            setShowAll(!showAll);
            setFind("");
          }}
        >
          {showAll ? "Show fewer" : `Show all ${options.length}`}
        </LinkButton>
      )}
    </>
  );
}

/** Institute codes with their names, looked up only once shown. */
export function useInstituteNames(codes: string[], enabled: boolean) {
  const sorted = [...codes].sort();
  return useQuery({
    queryKey: ["institutes", sorted],
    queryFn: () => fetchInstituteNames(sorted),
    enabled: enabled && sorted.length > 0,
    staleTime: Infinity,
  }).data;
}

export function FacetOptions({
  facet,
  overview,
  selected,
  onChange,
}: {
  facet: FacetDefinition;
  overview: Overview | undefined;
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  const options = facetOptions(facet, overview, selected);
  const names = useInstituteNames(
    options.map(({ value }) => value),
    Boolean(facet.institutes),
  );

  if (!overview) {
    return <p className="text-[13px] text-muted-foreground">Loading...</p>;
  }
  return (
    <OptionList
      title={facet.label}
      options={
        facet.institutes
          ? options.map((option) => ({
              ...option,
              label: names?.[option.value]
                ? `${names[option.value]} (${option.value})`
                : option.value,
            }))
          : options
      }
      selected={selected}
      onToggle={(value, checked) =>
        onChange(toggleFacetValue(facet, selected, value, checked))
      }
      depth={
        facet.children ? (value) => facetDepth(facet, value) : undefined
      }
    />
  );
}

export const useSubsets = (body: RequestBody, enabled: boolean) => {
  const { _text, aliases, institute, crop } = body;
  return useQuery({
    queryKey: ["subsets", { _text, aliases, institute, crop }],
    queryFn: () => fetchSubsets(body),
    enabled,
  });
};

export function SubsetOptions({
  body,
  selected,
  onChange,
}: {
  body: RequestBody;
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  const { data, isError } = useSubsets(body, true);
  if (isError) {
    return (
      <p className="text-[13px] text-destructive">Subsets could not be loaded</p>
    );
  }
  if (!data) {
    return <p className="text-[13px] text-muted-foreground">Loading...</p>;
  }
  return (
    <OptionList
      title="Subsets"
      options={data.map(({ uuid, title }) => ({ value: uuid, label: title }))}
      selected={selected}
      onToggle={(value, checked) =>
        onChange(
          checked
            ? [...selected, value]
            : selected.filter((item) => item !== value),
        )
      }
    />
  );
}
