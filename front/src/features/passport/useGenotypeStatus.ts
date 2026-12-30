import { useEffect, useSyncExternalStore } from "react";
import { genesysApi } from "@/api/clients";
import { genotypeMappingSource } from "@/config/apiConfig";

const { genotypeRecords, genesysGenotypeRecords } = genesysApi;
const usesGenesys = genotypeMappingSource !== "internal";
const usesInternal = genotypeMappingSource !== "genesys";

export type GenotypeInfo = {
  /** Genotype IDs, in the order the mapping source prefers them. */
  ids: string[];
  status: string;
  loading: boolean;
};

export function genotypeInfoFor(accession: string): GenotypeInfo {
  const internal: string[] = usesInternal
    ? genotypeRecords.getGenotypeIds(accession)
    : [];
  const genesys: string[] = usesGenesys
    ? genesysGenotypeRecords.getGenotypeIds(accession)
    : [];
  const loading =
    genotypeRecords.isPending(accession) ||
    (usesGenesys && genesysGenotypeRecords.isPending(accession));
  const recorded: string | undefined = genotypeRecords
    .getRows(accession)
    .at(-1)?.Status;

  return {
    ids: [
      ...new Set(
        genotypeMappingSource === "hybrid_genesys_first"
          ? [...genesys, ...internal]
          : [...internal, ...genesys],
      ),
    ],
    status:
      recorded ??
      (genesys.length > 0
        ? "Completed"
        : accession.startsWith("AGG")
          ? "TBC"
          : "N/A"),
    loading,
  };
}

/** Loads genotype records for the accessions and re-renders as they arrive. */
export function useGenotypeStatus(accessions: string[]) {
  useSyncExternalStore(genotypeRecords.subscribe, genotypeRecords.getVersion);
  useSyncExternalStore(
    genesysGenotypeRecords.subscribe,
    genesysGenotypeRecords.getVersion,
  );

  useEffect(() => {
    if (accessions.length === 0) return;
    const report = (error: unknown) =>
      console.error("Failed to load genotype records:", error);
    genotypeRecords.ensure(accessions).catch(report);
    if (usesGenesys) genesysGenotypeRecords.ensure(accessions).catch(report);
  }, [accessions]);
}
