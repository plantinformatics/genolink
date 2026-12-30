import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
} from "react";
import { useQueries } from "@tanstack/react-query";
import { Check } from "lucide-react";
import country2Region from "shared-data/Country2Region.json";
import { genolinkInternalApi } from "@/api/clients";
import { Button, LinkButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PASSPORT_PAGE_SIZE } from "@/config/paging";
import { useSelection } from "@/features/selection/SelectionProvider";
import { cn, formatNumber } from "@/lib/utils";
import type { Accession } from "./api";
import { METADATA_COLUMNS, renderMetadataCell } from "./columns";
import {
  genotypeInfoFor,
  useGenotypeStatus,
  type GenotypeInfo,
} from "./useGenotypeStatus";
import type { PassportSearch } from "./usePassportSearch";

const labels = new Map(METADATA_COLUMNS.map(({ id, label }) => [id, label]));
const countryByCode = new Map(
  country2Region.map((country) => [
    String(country["country-code"]),
    { region: country.region, subRegion: country["sub-region"] },
  ]),
);
const DEFAULT_WIDTHS: Record<string, number> = {
  accessionNumber: 152,
  accessionName: 145,
  cropName: 92,
  taxonomy: 190,
  provenance: 135,
  sampStat: 212,
  genotypeStatus: 132,
  acquisitionDate: 120,
  aliases: 240,
  holdingInstitute: 240,
  donorInstitute: 240,
};
const MIN_WIDTH = 80;
const MAX_FIT_WIDTH = 600;
const widthOf = (widths: Record<string, number>, id: string) =>
  widths[id] ?? DEFAULT_WIDTHS[id] ?? 160;

const MONTHS =
  "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** Genesys dates are YYYYMMDD, with 00 or dashes for parts nobody recorded. */
export function formatDate(value: unknown) {
  const date = String(value ?? "");
  if (!/^\d{4}/.test(date)) return date || "N/A";
  const month = MONTHS[Number(date.slice(4, 6)) - 1];
  const day = Number(date.slice(6, 8));
  return [month && day ? day : "", month ?? "", date.slice(0, 4)]
    .filter(Boolean)
    .join(" ");
}

type LazyColumns = {
  preferredAliases?: Record<string, string>;
  datasetInfo?: Record<string, { doi?: string; url: string }[]>;
};

/** Columns that need their own request, made only while they are shown. */
function useLazyColumns(rows: Accession[], columns: string[]): LazyColumns {
  const pages = useMemo(() => {
    const accessions = rows.map((row) => row.accessionNumber);
    return Array.from(
      { length: Math.ceil(accessions.length / PASSPORT_PAGE_SIZE) },
      (_, i) =>
        accessions.slice(i * PASSPORT_PAGE_SIZE, (i + 1) * PASSPORT_PAGE_SIZE),
    );
  }, [rows]);
  const merge = <T,>(results: { data?: Record<string, T> }[]) =>
    Object.assign({}, ...results.map(({ data }) => data)) as Record<string, T>;

  const preferredAliases = useQueries({
    queries: (columns.includes("preferredAlias") ? pages : []).map((page) => ({
      queryKey: ["preferredAliases", page],
      queryFn: () =>
        genolinkInternalApi.fetchPreferredAliasesForAccessions(page) as Promise<
          Record<string, string>
        >,
      staleTime: Infinity,
    })),
    combine: (results) =>
      results.some((result) => result.isPending) ? undefined : merge(results),
  });
  const datasetInfo = useQueries({
    queries: (columns.includes("datasetDoi") ? pages : []).map((page) => ({
      queryKey: ["datasetInfo", page],
      queryFn: () =>
        genolinkInternalApi.fetchDatasetInfoForAccessions(page) as Promise<
          Record<string, { doi?: string; url: string }[]>
        >,
      staleTime: Infinity,
    })),
    combine: (results) =>
      results.some((result) => result.isPending) ? undefined : merge(results),
  });
  return { preferredAliases, datasetInfo };
}

const Row = memo(function Row({
  row,
  columns,
  isSelected,
  isExpanded,
  genotypeStatus,
  genotypeIds,
  genotypeLoading,
  lazy,
  onSelect,
  onExpand,
}: {
  row: Accession;
  columns: string[];
  isSelected: boolean;
  isExpanded: boolean;
  genotypeStatus: string;
  genotypeIds: string;
  genotypeLoading: boolean;
  lazy: LazyColumns;
  onSelect: (accession: string, checked: boolean, range: boolean) => void;
  onExpand: (accession: string) => void;
}) {
  const accession = row.accessionNumber;
  const shiftKey = useRef(false);
  const context = {
    status: genotypeLoading ? (
      <span className="text-muted-foreground">Loading...</span>
    ) : genotypeStatus === "Completed" ? (
      <span className="inline-flex items-center gap-1.5 align-middle font-medium text-link">
        <Check className="size-3.5" aria-hidden />
        Completed
      </span>
    ) : (
      <span className="text-muted-foreground">{genotypeStatus}</span>
    ),
    genotypeID: genotypeLoading ? "Loading..." : genotypeIds || "N/A",
    preferredAlias: lazy.preferredAliases?.[accession],
    preferredAliasLoading: !lazy.preferredAliases,
    datasetInfoForAcc: lazy.datasetInfo?.[accession],
    datasetInfoLoading: !lazy.datasetInfo,
    formatDate,
    countryByCode,
  };
  const background = isSelected
    ? "bg-tint"
    : "bg-background group-hover:bg-muted";

  return (
    <tr
      className="group"
      aria-selected={isSelected}
      onClick={(event) => {
        // Clicks on links and controls, or that end a text selection, are not
        // requests to open the row.
        const target = event.target as HTMLElement;
        if (target.closest("a, button, [data-select]")) return;
        if (window.getSelection()?.toString()) return;
        onExpand(accession);
      }}
    >
      <td
        data-select
        className={cn("sticky left-0 z-[1] h-[38px] border-b pl-4", background)}
      >
        <Checkbox
          checked={isSelected}
          aria-label={`Select ${accession}`}
          onClick={(event) => (shiftKey.current = event.shiftKey)}
          onCheckedChange={(checked) => {
            onSelect(accession, checked === true, shiftKey.current);
            shiftKey.current = false;
          }}
        />
      </td>
      {columns.map((id) => {
        const content = renderMetadataCell(id, row, context);
        return (
          <td
            key={id}
            title={
              !isExpanded && typeof content === "string" && content.length > 18
                ? content
                : undefined
            }
            className={cn(
              "h-[38px] border-b px-3",
              background,
              isExpanded ? "py-2 align-top wrap-anywhere" : "truncate",
              id === "acquisitionDate" && "tabular-nums",
              (content === "N/A" || content === "NA") && "text-muted-foreground",
            )}
          >
            {content}
          </td>
        );
      })}
    </tr>
  );
});

export function ResultsTable({
  search,
  columns,
  setColumns,
  onReset,
}: {
  search: PassportSearch;
  columns: string[];
  setColumns: (next: string[]) => void;
  onReset: () => void;
}) {
  const { rows, total, hasMore, isLoadingMore, loadMore, loadMoreFailed } =
    search;
  const { selected, setSelected } = useSelection();
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const lastPicked = useRef<string | null>(null);

  const accessions = useMemo(
    () => rows.map((row) => row.accessionNumber),
    [rows],
  );
  useGenotypeStatus(accessions);
  const lazy = useLazyColumns(rows, columns);
  const { preferredAliases, datasetInfo } = lazy;
  const lazyColumns = useMemo(
    () => ({ preferredAliases, datasetInfo }),
    [preferredAliases, datasetInfo],
  );

  // A new search starts at its first row.
  const searchKey = search.search;
  useEffect(() => {
    container.current?.scrollTo?.({ top: 0 });
    setExpanded(null);
    lastPicked.current = null;
  }, [searchKey]);

  // Load the next rows shortly before the end comes into view.
  const canLoadMore =
    hasMore && !isLoadingMore && !loadMoreFailed && !search.isStale;
  useEffect(() => {
    if (!canLoadMore || !sentinel.current) return;
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && loadMore(),
      { root: container.current, rootMargin: "300px" },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [canLoadMore, loadMore, rows.length]);

  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const onSelect = useCallback(
    (accession: string, checked: boolean, range: boolean) => {
      const all = rowsRef.current;
      const indexOf = (value: string | null) =>
        all.findIndex((row) => row.accessionNumber === value);
      const index = indexOf(accession);
      const from = range ? indexOf(lastPicked.current) : -1;
      setSelected(
        from === -1
          ? [all[index]]
          : all.slice(Math.min(from, index), Math.max(from, index) + 1),
        checked,
      );
      lastPicked.current = accession;
    },
    [setSelected],
  );
  const onExpand = useCallback(
    (accession: string) =>
      setExpanded((current) => (current === accession ? null : accession)),
    [],
  );

  const selectedHere = accessions.filter((item) => selected.has(item)).length;

  const startResize = (event: PointerEvent, id: string) => {
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    const startX = event.clientX;
    const startWidth = widthOf(widths, id);
    handle.setPointerCapture(event.pointerId);
    const move = (moved: globalThis.PointerEvent) =>
      setWidths((current) => ({
        ...current,
        [id]: Math.max(MIN_WIDTH, startWidth + moved.clientX - startX),
      }));
    const stop = () => handle.removeEventListener("pointermove", move);
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", stop, { once: true });
  };

  /** Widens a column until its longest loaded value fits. */
  const fitColumn = (id: string) => {
    const index = columns.indexOf(id) + 2;
    const cells = container.current?.querySelectorAll<HTMLElement>(
      `tbody td:nth-child(${index})`,
    );
    const widest = Math.max(
      MIN_WIDTH,
      ...[...(cells ?? [])].map((cell) => cell.scrollWidth + 2),
    );
    setWidths((current) => ({
      ...current,
      [id]: Math.min(MAX_FIT_WIDTH, widest),
    }));
  };

  const dropOn = (event: DragEvent<HTMLElement>, target: string) => {
    event.preventDefault();
    if (!dragged || dragged === target) return;
    const box = event.currentTarget.getBoundingClientRect();
    const after = event.clientX > box.left + box.width / 2;
    const next = columns.filter((id) => id !== dragged);
    next.splice(next.indexOf(target) + (after ? 1 : 0), 0, dragged);
    setColumns(next);
  };

  if (search.isError) {
    return (
      <div className="flex-1 px-5 py-14 text-center" role="alert">
        <h2 className="text-[15px] font-semibold">
          Accessions could not be loaded
        </h2>
        <p className="mb-4 mt-1.5 text-muted-foreground">
          Genesys may be busy, or your connection may have dropped.
        </p>
        <Button onClick={search.retry}>Try again</Button>
      </div>
    );
  }
  if (!search.isLoading && !search.isStale && rows.length === 0) {
    return (
      <div className="flex-1 px-5 py-14 text-center">
        <h2 className="text-[15px] font-semibold">No accessions match</h2>
        <p className="mb-4 mt-1.5 text-muted-foreground">
          Remove a filter or change the search text.
        </p>
        <Button onClick={onReset}>Reset filters</Button>
      </div>
    );
  }

  return (
    <div
      ref={container}
      tabIndex={0}
      role="region"
      aria-label="Accession results"
      aria-busy={search.isLoading || search.isStale}
      className="relative min-h-0 flex-1 overflow-auto overscroll-x-contain focus-visible:outline-offset-[-2px]"
    >
      <table
        className={cn(
          "min-w-full table-fixed border-separate border-spacing-0 text-[13.5px]",
          search.isStale && "opacity-50",
        )}
        style={{
          width: columns.reduce((sum, id) => sum + widthOf(widths, id), 44),
        }}
      >
        <colgroup>
          <col style={{ width: 44 }} />
          {columns.map((id) => (
            <col key={id} style={{ width: widthOf(widths, id) }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th className="sticky left-0 top-0 z-[3] h-[38px] border-b bg-background pl-4 text-left">
              <Checkbox
                aria-label="Select all loaded rows"
                disabled={rows.length === 0}
                checked={
                  selectedHere === 0
                    ? false
                    : selectedHere === rows.length || "indeterminate"
                }
                onCheckedChange={(checked) =>
                  setSelected(rows, checked === true)
                }
              />
            </th>
            {columns.map((id) => (
              <th
                key={id}
                scope="col"
                draggable
                onDragStart={(event) => {
                  setDragged(id);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", id);
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => dropOn(event, id)}
                onDragEnd={() => setDragged(null)}
                title="Drag to move this column"
                className={cn(
                  "sticky top-0 z-[2] h-[38px] cursor-grab truncate border-b bg-background px-3 text-left text-[13px] font-medium text-muted-foreground",
                  dragged === id && "opacity-50",
                )}
              >
                {labels.get(id)}
                <span
                  aria-hidden
                  draggable
                  onDragStart={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onPointerDown={(event) => startResize(event, id)}
                  onDoubleClick={() => fitColumn(id)}
                  title="Drag to resize, double-click to fit"
                  className="absolute inset-y-0 right-0 w-2 cursor-col-resize touch-none border-r border-transparent hover:border-brand"
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {search.isLoading
            ? Array.from({ length: 14 }, (_, i) => (
                <tr key={i} aria-hidden>
                  <td className="h-[38px] border-b" />
                  {columns.map((id) => (
                    <td key={id} className="border-b px-3">
                      <span className="block h-2.5 w-3/5 animate-pulse rounded bg-muted" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row, index) => {
                const accession = row.accessionNumber;
                const info: GenotypeInfo = genotypeInfoFor(accession);
                return (
                  <Row
                    key={`${accession}-${row.uuid ?? index}`}
                    row={row}
                    columns={columns}
                    isSelected={selected.has(accession)}
                    isExpanded={expanded === accession}
                    genotypeStatus={info.status}
                    genotypeIds={info.ids.join(", ")}
                    genotypeLoading={info.loading}
                    lazy={lazyColumns}
                    onSelect={onSelect}
                    onExpand={onExpand}
                  />
                );
              })}
        </tbody>
      </table>
      <div ref={sentinel} />
      <div
        className="sticky left-0 p-3.5 text-center text-[13px] text-muted-foreground"
        role="status"
      >
        {search.isLoading ? (
          "Loading accessions..."
        ) : loadMoreFailed ? (
          <>
            More rows could not be loaded.{" "}
            <LinkButton onClick={() => loadMore()}>Try again</LinkButton>
          </>
        ) : hasMore ? (
          <>
            Showing {formatNumber(rows.length)} of {formatNumber(total)}.{" "}
            {isLoadingMore ? (
              "Loading more..."
            ) : (
              <LinkButton onClick={() => loadMore()}>Load more</LinkButton>
            )}
          </>
        ) : (
          `All ${formatNumber(rows.length)} shown`
        )}
      </div>
    </div>
  );
}
