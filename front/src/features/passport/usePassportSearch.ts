import { useCallback, useMemo } from "react";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { fetchAccessions, fetchOverview, resolveList, type Search } from "./api";
import {
  isListInLink,
  parseFilters,
  serialiseFilters,
  toRequestBody,
  type Filters,
  type PastedList,
} from "./filters";

/** The filters, read from and written to the page address. */
export function useFilters() {
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const stateList = (state as { list?: PastedList } | null)?.list ?? null;
  const filters = useMemo(
    () => parseFilters(search, stateList),
    [search, stateList],
  );

  const setFilters = useCallback(
    (next: Filters) => {
      const { list } = next;
      navigate(
        { search: serialiseFilters(next) },
        // Long lists do not fit in an address; the browser history keeps them.
        { state: list && !isListInLink(list) ? { list } : null },
      );
    },
    [navigate],
  );

  return { filters, setFilters };
}

/** Rows and filter counts for the current filters. */
export function usePassportSearch(filters: Filters, select: string) {
  const { list } = filters;
  const resolved = useQuery({
    queryKey: ["list", list],
    queryFn: () => resolveList(list!),
    enabled: list !== null,
  });
  const ready = list === null || resolved.isSuccess;

  const search = useMemo<Search>(
    () => ({
      body: toRequestBody(filters, resolved.data),
      genotyped: filters.genotyped,
    }),
    [filters, resolved.data],
  );

  const rowsQuery = useInfiniteQuery({
    queryKey: ["accessions", search, select],
    queryFn: ({ pageParam, signal }) =>
      fetchAccessions(search, { select, signal, ...pageParam }),
    initialPageParam: { page: 0 } as { page: number; filterCode?: string },
    getNextPageParam: (_, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.content.length, 0);
      const more =
        pages[pages.length - 1].content.length > 0 &&
        loaded < pages[0].totalElements;
      return more
        ? { page: pages.length, filterCode: pages[0].filterCode }
        : undefined;
    },
    enabled: ready,
    placeholderData: keepPreviousData,
  });

  const overviewQuery = useQuery({
    queryKey: ["overview", search],
    queryFn: ({ signal }) => fetchOverview(search, signal),
    enabled: ready,
    placeholderData: keepPreviousData,
  });

  const rows = useMemo(
    () => rowsQuery.data?.pages.flatMap((page) => page.content) ?? [],
    [rowsQuery.data],
  );

  return {
    search,
    rows,
    total: rowsQuery.data?.pages[0]?.totalElements ?? 0,
    filterCode: rowsQuery.data?.pages[0]?.filterCode,
    /** Accessions the pasted list was resolved to. */
    listMatches: list ? resolved.data?.length : undefined,
    overview: overviewQuery.data,
    overviewFailed: overviewQuery.isError,
    /** Nothing to show yet. */
    isLoading: !resolved.isError && rowsQuery.isPending,
    /** The rows shown belong to the previous filters. */
    isStale: rowsQuery.isPlaceholderData || (!ready && !resolved.isError),
    isError: resolved.isError || (rowsQuery.isError && rows.length === 0),
    hasMore: rowsQuery.hasNextPage,
    isLoadingMore: rowsQuery.isFetchingNextPage,
    loadMoreFailed: rowsQuery.isFetchNextPageError,
    loadMore: rowsQuery.fetchNextPage,
    retry: () => {
      if (resolved.isError) resolved.refetch();
      else rowsQuery.refetch();
      if (overviewQuery.isError) overviewQuery.refetch();
    },
  };
}

export type PassportSearch = ReturnType<typeof usePassportSearch>;
