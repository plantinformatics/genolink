import { Fragment } from "react";
import { genesysServer } from "../../config/apiConfig";
import { germplasmStorageMapping } from "./codes";

const genesysBaseUrl = new URL(genesysServer);
genesysBaseUrl.hostname = genesysBaseUrl.hostname.replace(/^api\./, "www.");

export const METADATA_FIELDS_STORAGE_KEY =
  "genolink.metadata.selectedFields.v1";

/**
 * Columns user can show/hide.
 * apiParams are the Genesys select fields required to render the column.
 * If apiParams is [], it means "computed locally", no Genesys select needed.
 */
export const METADATA_COLUMNS = [
  {
    id: "instituteCode",
    label: "Institute code",
    apiParams: ["instituteCode"],
  },
  {
    id: "holdingInstitute",
    label: "Holding institute",
    apiParams: ["institute.fullName"],
  },
  {
    id: "accessionNumber",
    label: "Accession",
    apiParams: ["accessionNumber", "uuid"],
  },
  {
    id: "accessionName",
    label: "Name",
    apiParams: ["accessionName"],
  },
  { id: "preferredAlias", label: "Preferred alias", apiParams: [] },
  { id: "pedigree", label: "Pedigree", apiParams: ["ancest"] },
  { id: "mlsStatus", label: "MLS status", apiParams: ["mlsStatus"] },
  { id: "aliases", label: "Other names", apiParams: ["aliases"] },
  { id: "remarks", label: "Remarks", apiParams: ["remarks.remark"] },
  { id: "taxonomy", label: "Taxonomy", apiParams: ["taxonomy.taxonName"] },
  { id: "cropName", label: "Crop", apiParams: ["cropName"] },
  { id: "genus", label: "Genus", apiParams: ["taxonomy.genus"] },
  { id: "species", label: "Species", apiParams: ["taxonomy.species"] },
  { id: "storage", label: "Germplasm storage", apiParams: ["storage"] },
  {
    id: "sampStat",
    label: "Biological status",
    apiParams: ["sampStat"],
  },
  {
    id: "donorInstitute",
    label: "Donor",
    apiParams: ["donorName", "donorCode"],
  },
  {
    id: "provenance",
    label: "Origin",
    apiParams: ["countryOfOrigin.name"],
  },
  { id: "region", label: "Region", apiParams: ["countryOfOrigin.codeNum"] },
  {
    id: "subRegion",
    label: "Sub-region",
    apiParams: ["countryOfOrigin.codeNum"],
  },
  {
    id: "acquisitionDate",
    label: "Acquired",
    apiParams: ["acquisitionDate"],
  },
  { id: "doi", label: "DOI", apiParams: ["doi"] },
  { id: "datasetDoi", label: "Dataset DOI", apiParams: [] },
  {
    id: "subsets",
    label: "Subsets",
    apiParams: ["subsets.title"],
  },
  {
    id: "available",
    label: "Available for distribution",
    apiParams: ["available"],
  },
  { id: "curationType", label: "Curation type", apiParams: ["curationType"] },
  { id: "lastUpdated", label: "Last updated", apiParams: ["lastModifiedDate"] },
  {
    id: "pdciScore",
    label: "PDCI score",
    apiParams: ["pdci.score"],
  },
  // computed / local-only (no Genesys select needed)
  { id: "genotypeStatus", label: "Genotype data", apiParams: [] },
  { id: "genotypeId", label: "Genotype ID", apiParams: [] },
];

// Always fetched (even if user hides those columns): the genotype search and
// the export of selected rows need them.
export const REQUIRED_GENESYS_SELECT_FIELDS = [
  "uuid",
  "accessionNumber",
  "accessionName",
  "instituteCode",
  "doi",
];

export const DEFAULT_SELECTED_METADATA_COLUMNS = [
  "accessionNumber",
  "accessionName",
  "cropName",
  "taxonomy",
  "provenance",
  "sampStat",
  "genotypeStatus",
  "genotypeId",
  "acquisitionDate",
  "donorInstitute",
];

export function sanitizeSelectedColumns(selectedIds) {
  const allowed = new Set(METADATA_COLUMNS.map((c) => c.id));
  const ids = Array.isArray(selectedIds)
    ? selectedIds.filter((id) => allowed.has(id))
    : [];
  return ids.length > 0 ? ids : DEFAULT_SELECTED_METADATA_COLUMNS;
}

export function loadSelectedColumnsFromStorage() {
  try {
    const raw = localStorage.getItem(METADATA_FIELDS_STORAGE_KEY);
    if (!raw) return DEFAULT_SELECTED_METADATA_COLUMNS;
    const parsed = JSON.parse(raw);
    return sanitizeSelectedColumns(parsed);
  } catch {
    return DEFAULT_SELECTED_METADATA_COLUMNS;
  }
}

export function saveSelectedColumnsToStorage(selectedIds) {
  localStorage.setItem(
    METADATA_FIELDS_STORAGE_KEY,
    JSON.stringify(selectedIds),
  );
}

/**
 * Build Genesys select string from selected column IDs.
 * Always includes REQUIRED_GENESYS_SELECT_FIELDS.
 */
export function buildGenesysSelect(selectedIds) {
  const selected = sanitizeSelectedColumns(selectedIds);
  const byId = new Map(METADATA_COLUMNS.map((c) => [c.id, c]));

  const selectSet = new Set(REQUIRED_GENESYS_SELECT_FIELDS);

  for (const id of selected) {
    const col = byId.get(id);
    if (!col) continue;
    (col.apiParams || []).forEach((p) => selectSet.add(p));
  }

  return Array.from(selectSet).join(",");
}

export function renderMetadataCell(colId, item, ctx) {
  switch (colId) {
    case "instituteCode":
      return item.instituteCode || "N/A";

    case "holdingInstitute":
      return item["institute.fullName"] || "N/A";

    case "accessionNumber":
      return (
        <a
          className="font-medium text-foreground underline-offset-4 hover:text-link hover:underline"
          href={`${genesysBaseUrl.origin}/a/${item.uuid}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {item.accessionNumber || "N/A"}
        </a>
      );

    case "accessionName":
      return item.accessionName || "N/A";

    case "preferredAlias":
      if (ctx.preferredAliasLoading) return "Loading...";
      return ctx.preferredAlias || "NA";

    case "pedigree":
      return item.ancest || "N/A";

    case "mlsStatus":
      return item.mlsStatus === true
        ? "True"
        : item.mlsStatus === false
          ? "False"
          : "N/A";

    case "aliases":
      return item.aliases && item.aliases.length > 0
        ? item.aliases
            .map(
              (alias) =>
                `${alias.name}${alias.usedBy ? ` ${alias.usedBy}` : ""}`,
            )
            .join(", ")
        : "N/A";

    case "remarks":
      return item["remarks.remark"] || "N/A";

    case "taxonomy": {
      // Genus and species are set in italics, the authorities are not.
      const [genus, species, ...rest] = (
        item["taxonomy.taxonName"] || ""
      ).split(" ");
      if (!genus) return "N/A";
      return (
        <span title={item["taxonomy.taxonName"]}>
          <i>{[genus, species].filter(Boolean).join(" ")}</i> {rest.join(" ")}
        </span>
      );
    }

    case "cropName":
      return item.cropName || "N/A";

    case "genus":
      return item["taxonomy.genus"] || "N/A";

    case "species":
      return item["taxonomy.species"] || "N/A";

    case "storage": {
      const s = item["storage"];
      return s
        ? s
            .toString()
            .match(/.{1,2}/g)
            ?.map((code) => germplasmStorageMapping[parseInt(code)])
            .filter(Boolean)
            .join(", ") || "N/A"
        : "N/A";
    }

    case "sampStat":
      return item.sampStat || "N/A";

    case "donorInstitute": {
      const name = item.donorName || "";
      const code = item.donorCode || "";
      if (name && code) return `${name}, ${code}`;
      if (name) return name;
      if (code) return code;
      return "N/A";
    }

    case "provenance":
      return item["countryOfOrigin.name"] || "N/A";

    case "region":
      return (
        ctx.countryByCode.get(String(item["countryOfOrigin.codeNum"]))
          ?.region || "N/A"
      );

    case "subRegion":
      return (
        ctx.countryByCode.get(String(item["countryOfOrigin.codeNum"]))
          ?.subRegion || "N/A"
      );

    case "acquisitionDate":
      return ctx.formatDate(item.acquisitionDate);

    case "doi":
      return item.doi || "N/A";

    case "datasetDoi": {
      if (ctx.datasetInfoLoading) {
        return "Loading...";
      }

      const datasetInfo = ctx.datasetInfoForAcc;
      if (!Array.isArray(datasetInfo) || datasetInfo.length === 0) {
        return "N/A";
      }

      return (
        <span>
          {datasetInfo.map((entry, index) => (
            <Fragment key={`${entry.doi || entry.url}-${index}`}>
              {index > 0 ? ", " : null}
              <a
                className="text-link underline-offset-4 hover:underline"
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => event.stopPropagation()}
              >
                {entry.doi || entry.url}
              </a>
            </Fragment>
          ))}
        </span>
      );
    }

    case "subsets": {
      const subsetTitles = item["subsets.title"];
      return Array.isArray(subsetTitles) && subsetTitles.length > 0
        ? subsetTitles.join(", ")
        : "N/A";
    }

    case "available":
      return item.available === true
        ? "True"
        : item.available === false
          ? "False"
          : "N/A";

    case "curationType":
      return item.curationType ? item.curationType : "N/A";

    case "lastUpdated":
      return item.lastModifiedDate || "N/A";

    case "genotypeStatus":
      return ctx.status;

    case "genotypeId":
      return ctx.genotypeID;

    case "pdciScore":
      return item["pdci.score"] || "N/A";

    default:
      return "N/A";
  }
}
