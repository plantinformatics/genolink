import { useMemo, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button, LinkButton } from "@/components/ui/button";
import { SelectionBar } from "@/features/selection/SelectionBar";
import {
  SELECTION_LIMIT,
  useSelection,
} from "@/features/selection/SelectionProvider";
import { cn, formatNumber } from "@/lib/utils";
import { fetchAccessions } from "./api";
import { REQUIRED_GENESYS_SELECT_FIELDS } from "./columns";
import { ColumnsPopover } from "./ColumnsPopover";
import { ExportDialog } from "./ExportDialog";
import { defaultFilters } from "./filters";
import { FilterRail } from "./FilterRail";
import { ResultsTable } from "./ResultsTable";
import { useColumns } from "./useColumns";
import {
  useFilters,
  usePassportSearch,
  type PassportSearch,
} from "./usePassportSearch";

/** Selects every match, loaded or not, as long as they fit in one search. */
function SelectAllMatching({ search }: { search: PassportSearch }) {
  const { selected, setSelected } = useSelection();
  const [isLoading, setIsLoading] = useState(false);
  const { rows, total, hasMore, filterCode } = search;

  const allSelected = useMemo(
    () =>
      !hasMore && rows.every((row) => selected.has(row.accessionNumber)),
    [hasMore, rows, selected],
  );

  if (total === 0 || search.isStale) return null;
  if (total > SELECTION_LIMIT) {
    return (
      <span className="text-[13px] text-muted-foreground max-xl:hidden">
        Narrow to {formatNumber(SELECTION_LIMIT)} to select all
      </span>
    );
  }
  if (allSelected) {
    return (
      <span className="text-[13px] text-muted-foreground">
        All {formatNumber(total)} selected
      </span>
    );
  }

  const selectAll = async () => {
    if (!hasMore) return setSelected(rows, true);
    setIsLoading(true);
    try {
      const { content } = await fetchAccessions(search.search, {
        select: REQUIRED_GENESYS_SELECT_FIELDS.join(","),
        size: SELECTION_LIMIT,
        filterCode,
      });
      setSelected(content, true);
    } catch {
      toast.error("The accessions could not be selected. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <LinkButton onClick={selectAll} disabled={isLoading}>
      {isLoading ? "Selecting..." : `Select all ${formatNumber(total)} matching`}
    </LinkButton>
  );
}

export function PassportScreen({
  onGetGenotypes,
}: {
  onGetGenotypes: () => void;
}) {
  const { filters, setFilters } = useFilters();
  const { columns, setColumns, select } = useColumns();
  const search = usePassportSearch(filters, select);
  const [railOpen, setRailOpen] = useState(false);

  // Someone pasting a list expects to see all of it, so say what is hidden.
  const missingFromList =
    filters.historic === "exclude" &&
    !search.isLoading &&
    !search.isStale &&
    search.listMatches !== undefined &&
    search.total < search.listMatches;

  return (
    <div className="grid h-full grid-cols-[304px_minmax(0,1fr)] max-lg:flex max-lg:flex-col">
      <aside
        id="filters"
        aria-label="Filters"
        className={cn(
          "overflow-y-auto border-r px-4.5 pb-6 pt-4 max-lg:min-h-0 max-lg:flex-1 max-lg:border-r-0",
          !railOpen && "max-lg:hidden",
        )}
      >
        <FilterRail filters={filters} setFilters={setFilters} search={search} />
      </aside>
      <main
        className={cn(
          "flex min-h-0 min-w-0 flex-1 flex-col",
          // On small screens the open filters cover all but the toolbar.
          railOpen &&
            "max-lg:flex-none max-lg:border-t max-lg:[&>:not(:first-child,.toolbar)]:hidden",
        )}
      >
        <h1 className="sr-only">Accessions</h1>
        <div className="toolbar flex min-h-[57px] shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1.5 border-b px-4 py-2.5">
          <Button
            className="lg:hidden"
            aria-expanded={railOpen}
            aria-controls="filters"
            onClick={() => setRailOpen(!railOpen)}
          >
            <SlidersHorizontal aria-hidden />
            {railOpen ? "Show results" : "Filters"}
          </Button>
          <span role="status">
            {search.isError ? null : search.isLoading ? (
              <span className="text-muted-foreground">Searching...</span>
            ) : (
              <span className={cn(search.isStale && "opacity-50")}>
                <strong className="font-semibold tabular-nums">
                  {formatNumber(search.total)}
                </strong>{" "}
                {search.total === 1 ? "accession" : "accessions"}
                {filters.list?.kind === "accessions" &&
                  ` for ${formatNumber(filters.list.values.length)} pasted`}
              </span>
            )}
          </span>
          <SelectAllMatching search={search} />
          {missingFromList && (
            <span className="text-[13px] text-muted-foreground">
              Historical accessions are left out.{" "}
              <LinkButton
                onClick={() => setFilters({ ...filters, historic: "include" })}
              >
                Include them
              </LinkButton>
            </span>
          )}
          <div
            className={cn(
              "ml-auto flex flex-wrap gap-2.5 max-sm:ml-0",
              railOpen && "max-lg:hidden",
            )}
          >
            <ColumnsPopover columns={columns} setColumns={setColumns} />
            <ExportDialog search={search.search} total={search.total} />
          </div>
        </div>
        <ResultsTable
          search={search}
          columns={columns}
          setColumns={setColumns}
          onReset={() => setFilters(defaultFilters())}
        />
        <SelectionBar onGetGenotypes={onGetGenotypes} />
      </main>
    </div>
  );
}
