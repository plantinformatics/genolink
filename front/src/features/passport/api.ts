import axios from "axios";
import { GENESYS_API_BASE, genotypedParam } from "@/api/GenesysApi";
import { genolinkInternalApi } from "@/api/clients";
import { PASSPORT_PAGE_SIZE } from "@/config/paging";
import type { Overview } from "./facets";
import type { PastedList, RequestBody } from "./filters";

/** One row as Genesys returns it; the fields present depend on `select`. */
export type Accession = {
  accessionNumber: string;
  accessionName?: string | null;
  uuid?: string;
  instituteCode?: string;
  doi?: string | null;
  [field: string]: unknown;
};

export type AccessionPage = {
  content: Accession[];
  totalElements: number;
  filterCode?: string;
};

export type Search = { body: RequestBody; genotyped: boolean };

const post = async <T>(path: string, body: unknown, signal?: AbortSignal) =>
  (await axios.post<T>(`${GENESYS_API_BASE}${path}`, body, { signal })).data;

/**
 * One page of rows. Pages after the first name the first page's filterCode
 * instead of repeating the search.
 */
export const fetchAccessions = (
  { body, genotyped }: Search,
  {
    select,
    page = 0,
    size = PASSPORT_PAGE_SIZE,
    filterCode,
    signal,
  }: {
    select: string;
    page?: number;
    size?: number;
    filterCode?: string;
    signal?: AbortSignal;
  },
) =>
  post<AccessionPage>(
    `/accession/query?p=${page}&l=${size}&select=${encodeURIComponent(select)}` +
      (filterCode
        ? `&f=${encodeURIComponent(filterCode)}`
        : genotypedParam(genotyped)),
    filterCode ? {} : body,
    signal,
  );

export const fetchOverview = (
  { body, genotyped }: Search,
  signal?: AbortSignal,
) => post<Overview>(`/overview?l=100${genotypedParam(genotyped)}`, body, signal);

export const fetchInstituteNames = (codes: string[]) =>
  post<Record<string, string>>("/wiews/decode", codes);

export type Subset = { uuid: string; title: string };

export async function fetchSubsets(body: RequestBody): Promise<Subset[]> {
  type Page = { content: Subset[]; totalPages: number };
  const filter = {
    _text: body._text,
    aliases: body.aliases,
    institute: body.institute,
    crops: body.crop,
  };
  const page = (number: number) =>
    post<Page>(`/subset/filter?l=200&p=${number}`, filter);

  const first = await page(0);
  const rest = await Promise.all(
    Array.from({ length: Math.max((first.totalPages || 1) - 1, 0) }, (_, i) =>
      page(i + 1),
    ),
  );
  return [first, ...rest].flatMap(({ content }) =>
    content.map(({ uuid, title }) => ({ uuid, title })),
  );
}

/** The server answers 404 when none of the IDs are known. */
const emptyWhenNotFound = (error: unknown): string[] => {
  if (axios.isAxiosError(error) && error.response?.status === 404) return [];
  throw error;
};

/** The accession numbers a pasted list stands for. */
export async function resolveList({ kind, values }: PastedList) {
  const accessions: string[] =
    kind === "accessions"
      ? values
      : await (kind === "genotypeIds"
          ? genolinkInternalApi.genotypeIdMapping(values)
          : genolinkInternalApi.preferredAliasMapping(values)
        ).catch(emptyWhenNotFound);

  return [
    ...new Set(
      (Array.isArray(accessions) ? accessions : []).map((accession) =>
        accession.replace(/"/g, "").trim().toUpperCase(),
      ),
    ),
  ];
}
