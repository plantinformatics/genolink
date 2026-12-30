import BaseApi from "./BaseApi";
import { genotypeMappingSource } from "../config/apiConfig";
import { BASE_PATH } from "../config/basePath";
import { genolinkInternalApi } from "./clients";
import country2Region from "shared-data/Country2Region.json";
import { normaliseGigwaBaseUrl } from "../utils/gigwaServerUrl";
import GenotypeRecordStore from "./GenotypeRecordStore";

import { germplasmStorageMapping } from "../features/passport/codes";

export const GENESYS_API_BASE = `${BASE_PATH}/api/genesys`;

// Asks the server to restrict the result to genotyped accessions. Pages after
// the first use the returned filterCode and do not repeat it.
export const genotypedParam = (hasGenotype) => (hasGenotype ? "&genotyped=1" : "");

const GENESYS_GENOTYPE_ID_BATCH_SIZE = 500;

class GenesysApi extends BaseApi {
  constructor() {
    super();
    this.accessionServerUrlMap = new Map();
    this.genotypeRecords = new GenotypeRecordStore(
      (accessions) => genolinkInternalApi.fetchGenotypeRecords(accessions),
      (rows) => this.addServerUrlsFromRows(rows),
    );
    // Genotype IDs held by Genesys itself, kept the same way.
    this.genesysGenotypeRecords = new GenotypeRecordStore(
      async (accessions) => {
        const { Samples } = (await this.genotypeInfo(accessions)) ?? {};
        return (Array.isArray(Samples) ? Samples : []).map((sample) => ({
          ...sample,
          Status: "Completed",
        }));
      },
      undefined,
      GENESYS_GENOTYPE_ID_BATCH_SIZE,
    );
  }

  getServerUrlsForAccessions(accessions = []) {
    if (!Array.isArray(accessions)) {
      return [];
    }

    const selectedServerUrls = new Set();

    accessions.forEach((accession) => {
      const accessionKey = this.normaliseAccessionNumber(accession);
      const serverUrls = this.accessionServerUrlMap.get(accessionKey);

      if (!serverUrls) {
        return;
      }

      serverUrls.forEach((serverUrl) => selectedServerUrls.add(serverUrl));
    });

    return Array.from(selectedServerUrls);
  }

  async genotypeInfo(accessionNumbers) {
    if (!Array.isArray(accessionNumbers) || accessionNumbers.length === 0) {
      return {
        Samples: [],
        totalRequestedAccessions: 0,
        totalMappedAccessions: 0,
        source: "genesys",
      };
    }

    const cleanedAccessions = [
      ...new Set(
        accessionNumbers
          .filter((item) => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ];

    if (cleanedAccessions.length === 0) {
      return {
        Samples: [],
        totalRequestedAccessions: 0,
        totalMappedAccessions: 0,
        source: "genesys",
      };
    }

    const endpoint = `${GENESYS_API_BASE}/genotype-ids`;

    const genotypeInfo = await this.post(endpoint, {
      accessionNumbers: cleanedAccessions,
    });

    this.addServerUrlsFromRows(genotypeInfo?.Samples);
    this.genotypeRecords.notify();

    return genotypeInfo;
  }

  normaliseServerUrl(serverUrl) {
    return normaliseGigwaBaseUrl(serverUrl);
  }

  addAccessionServerUrl(accession, serverUrl) {
    const accessionKey = this.normaliseAccessionNumber(accession);
    const normalisedServerUrl = this.normaliseServerUrl(serverUrl);

    if (!accessionKey || !normalisedServerUrl) {
      return;
    }

    if (!this.accessionServerUrlMap.has(accessionKey)) {
      this.accessionServerUrlMap.set(accessionKey, new Set());
    }

    this.accessionServerUrlMap.get(accessionKey).add(normalisedServerUrl);
  }

  addServerUrlsFromRows(rows = []) {
    if (!Array.isArray(rows)) {
      return;
    }

    rows.forEach((row) => {
      const accession =
        row.Accession ??
        row.accession ??
        row.accessionNumber ??
        row.acceNumb ??
        null;

      const serverUrl = row.serverUrl ?? row.ServerUrl ?? null;

      this.addAccessionServerUrl(accession, serverUrl);
    });
  }

  normaliseAccessionNumber(accession) {
    return String(accession || "")
      .replace(/"/g, "")
      .trim()
      .toUpperCase();
  }

  addUniqueAccessions(targetMap, accessions = []) {
    if (!Array.isArray(accessions)) {
      return;
    }

    accessions.forEach((accession) => {
      const cleaned = String(accession || "")
        .replace(/"/g, "")
        .trim();
      const normalised = this.normaliseAccessionNumber(cleaned);

      if (cleaned && normalised && !targetMap.has(normalised)) {
        targetMap.set(normalised, cleaned);
      }
    });
  }

  async fetchGenesysGenotypeIdMapByAccessions(accessions = []) {
    const accessionMap = new Map();
    this.addUniqueAccessions(accessionMap, accessions);

    const cleanedAccessions = Array.from(accessionMap.values());

    if (cleanedAccessions.length === 0) {
      return {};
    }

    const batchSize = 500;
    const genotypeIdMap = {};

    for (let i = 0; i < cleanedAccessions.length; i += batchSize) {
      const chunk = cleanedAccessions.slice(i, i + batchSize);

      try {
        const response = await this.genotypeInfo(chunk);
        const samples = Array.isArray(response?.Samples)
          ? response.Samples
          : [];

        samples.forEach((sample) => {
          const accession = sample.Accession;
          const genotypeId = String(sample.Sample ?? "").trim();

          if (!accession || !genotypeId) {
            return;
          }

          const currentIds = genotypeIdMap[accession] || [];

          if (!currentIds.includes(genotypeId)) {
            genotypeIdMap[accession] = [...currentIds, genotypeId];
          }
        });
      } catch (error) {
        console.error(
          "Failed to fetch Genesys genotype IDs for export:",
          error,
        );
      }
    }

    return genotypeIdMap;
  }

  async downloadFilteredData(filterData, selectedMappings, hasGenotype) {
    try {
      const pageSize = 10000;

      const batchSize = 50;
      const shouldDownloadDatasetDoi = Boolean(
        selectedMappings["Dataset DOI"],
      );
      const shouldDownloadPreferredAlias = Boolean(
        selectedMappings["Preferred Alias"],
      );
      const genesysSelectedMappings = { ...selectedMappings };
      delete genesysSelectedMappings["Dataset DOI"];
      delete genesysSelectedMappings["Preferred Alias"];
      const selectFields = Object.keys(genesysSelectedMappings).map(
        (field) => genesysSelectedMappings[field].apiParam,
      );

      const select = [...new Set(selectFields)].join(",");

      const firstGenesysEndpoint =
        `${GENESYS_API_BASE}/accession/query` +
        `?p=0&l=${pageSize}&select=${encodeURIComponent(select)}` +
        genotypedParam(hasGenotype);

      const firstGenesysResult = await this.post(
        firstGenesysEndpoint,
        filterData,
      );

      let allResults = firstGenesysResult.content || [];
      const filterCode = firstGenesysResult.filterCode;

      if (!firstGenesysResult || !firstGenesysResult.totalElements) {
        console.error("No data available or totalElements missing.");
        return;
      }

      const totalPages = Math.ceil(firstGenesysResult.totalElements / pageSize);

      const genesysRequests = [];
      for (let genesysPage = 1; genesysPage < totalPages; genesysPage++) {
        const endpoint =
          `${GENESYS_API_BASE}/accession/query` +
          `?${filterCode ? `f=${filterCode}&` : ""}p=${genesysPage}&l=${pageSize}&select=${encodeURIComponent(select)}` +
          genotypedParam(hasGenotype && !filterCode);

        genesysRequests.push(async () => {
          const response = await this.post(
            endpoint,
            filterCode ? {} : filterData,
          );
          return response;
        });
      }

      for (let i = 0; i < genesysRequests.length; i += batchSize) {
        const batch = genesysRequests.slice(i, i + batchSize);
        const batchResults = await Promise.all(batch.map((req) => req()));

        batchResults.forEach((genesysResult) => {
          if (genesysResult && genesysResult.content) {
            allResults.push(...genesysResult.content);
          }
        });
      }

      if (allResults.length > 0) {
        let datasetInfoMapping = {};
        let preferredAliasMapping = {};
        let genesysGenotypeIdMap = {};

        const accessionIds = allResults
          .map((item) => item.accessionNumber)
          .filter(Boolean);

        const shouldExportGenotypeId = Object.values(selectedMappings).some(
          (mapping) => mapping.apiParam === "GenotypeID",
        );

        const shouldExportStatus = Object.values(selectedMappings).some(
          (mapping) => mapping.apiParam === "status",
        );

        if (
          shouldExportStatus ||
          (shouldExportGenotypeId && genotypeMappingSource !== "genesys")
        ) {
          await this.genotypeRecords.ensure(accessionIds);
        }

        if (shouldDownloadDatasetDoi) {
          datasetInfoMapping =
            await genolinkInternalApi.fetchDatasetInfoForAccessions(
              accessionIds,
            );
        }

        if (shouldDownloadPreferredAlias) {
          preferredAliasMapping =
            await genolinkInternalApi.fetchPreferredAliasesForAccessions(
              accessionIds,
            );
        }

        if (
          shouldExportGenotypeId &&
          (genotypeMappingSource === "genesys" ||
            genotypeMappingSource === "hybrid_internal_first" ||
            genotypeMappingSource === "hybrid_genesys_first")
        ) {
          genesysGenotypeIdMap =
            await this.fetchGenesysGenotypeIdMapByAccessions(accessionIds);
        }

        const selectedMappingsForTSV = { ...selectedMappings };
        delete selectedMappingsForTSV["Country Code"];

        const tsvContent = this.generateTSV(
          allResults,
          selectedMappingsForTSV,
          genesysGenotypeIdMap,
          datasetInfoMapping,
          preferredAliasMapping,
        );

        this.downloadFile(
          tsvContent,
          "filtered_data_selected_fields.tsv",
          "text/tab-separated-values",
        );
      } else {
        console.error("No data available to export.");
      }
    } catch (error) {
      console.error("Error downloading filtered data:", error);
      throw error;
    }
  }

  generateTSV(
    data,
    selectedMappings,
    genesysGenotypeIdMap = {},
    datasetInfoMapping = {},
    preferredAliasMapping = {},
  ) {
    const header = Object.keys(selectedMappings)
      .map((field) => selectedMappings[field].tsvHeader)
      .join("\t");
    const rows = data.map((item) => {
      return Object.keys(selectedMappings)
        .map((field) => {
          const fieldPath = selectedMappings[field].apiParam;
          if (fieldPath === "status") {
            return (
              this.genotypeRecords.getRows(item.accessionNumber)[0]?.Status ??
              (item.accessionNumber.startsWith("AGG") ? "TBC" : "N/A")
            );
          }

          if (fieldPath === "GenotypeID") {
            const internalGenotypeIds =
              this.genotypeRecords.getGenotypeIds(item.accessionNumber);

            const genesysGenotypeIds =
              genesysGenotypeIdMap[item.accessionNumber] || [];

            let orderedIds;

            switch (genotypeMappingSource) {
              case "internal":
                orderedIds = internalGenotypeIds;
                break;

              case "genesys":
                orderedIds = genesysGenotypeIds;
                break;

              case "hybrid_genesys_first":
                orderedIds = [...genesysGenotypeIds, ...internalGenotypeIds];
                break;

              case "hybrid_internal_first":
              default:
                orderedIds = [...internalGenotypeIds, ...genesysGenotypeIds];
                break;
            }

            const uniqueIds = [
              ...new Set(
                orderedIds.map((id) => String(id ?? "").trim()).filter(Boolean),
              ),
            ];

            return uniqueIds.length > 0 ? uniqueIds.join(", ") : "N/A";
          }

          if (fieldPath === "datasetDoi") {
            const datasetInfo = datasetInfoMapping[item.accessionNumber];

            if (!Array.isArray(datasetInfo) || datasetInfo.length === 0) {
              return "N/A";
            }

            return (
              datasetInfo
                .map((entry) => entry?.doi || entry?.url)
                .filter(Boolean)
                .join(", ") || "N/A"
            );
          }

          if (fieldPath === "preferredAlias") {
            return preferredAliasMapping[item.accessionNumber] || "NA";
          }

          if (fieldPath === "subsets.title") {
            const subsetTitles = item["subsets.title"];
            return Array.isArray(subsetTitles) && subsetTitles.length > 0
              ? subsetTitles.join(", ")
              : "N/A";
          }

          if (fieldPath === "institute.fullName") {
            return item["institute.fullName"] || "";
          }

          if (fieldPath === "countryOfOrigin.name") {
            return item["countryOfOrigin.name"] || "";
          }

          if (fieldPath === "taxonomy.genus") {
            return item["taxonomy.genus"] || "";
          }

          if (fieldPath === "taxonomy.species") {
            return item["taxonomy.species"] || "";
          }

          if (fieldPath === "storage") {
            return item["storage"]
              ? item["storage"]
                  .toString()
                  .match(/.{1,2}/g)
                  ?.map((code) => germplasmStorageMapping[parseInt(code)])
                  .filter(Boolean)
                  .join(", ") || "N/A"
              : "N/A" || "";
          }

          if (fieldPath === "region") {
            return (
              country2Region.find(
                (country) =>
                  country["country-code"] == item["countryOfOrigin.codeNum"],
              )?.["region"] || ""
            );
          }

          if (fieldPath === "sub-region") {
            return (
              country2Region.find(
                (country) =>
                  country["country-code"] == item["countryOfOrigin.codeNum"],
              )?.["sub-region"] || ""
            );
          }

          if (fieldPath === "taxonomy.taxonName") {
            return item["taxonomy.taxonName"] || "";
          }
          if (fieldPath === "sampStat") {
            return item["sampStat"] || "";
          }
          if (fieldPath === "aliases") {
            return item.aliases && item.aliases.length > 0
              ? item.aliases
                  .map(
                    (alias) =>
                      `${alias.name}${alias.usedBy ? ` ${alias.usedBy}` : ""}`,
                  )
                  .join(", ")
              : "";
          }

          if (fieldPath === "remarks.remark") {
            return item["remarks.remark"] || "";
          }

          if (fieldPath === "acquisitionDate") {
            const dateStr = item.acquisitionDate;
            if (dateStr && dateStr.length === 8) {
              const year = dateStr.substring(0, 4);
              const month = dateStr.substring(4, 6);
              const day = dateStr.substring(6, 8);
              return `${day}-${month}-${year}`;
            }
            return dateStr || "";
          }

          if (fieldPath === "donorName") {
            const name = item["donorName"] || "";
            const code = item["donorCode"] || "";
            if (name && code) return `${name}, ${code}`;
            if (name) return name;
            if (code) return code;
            return "";
          }

          if (fieldPath === "pdci.score") {
            return item["pdci.score"] || "";
          }

          return item[fieldPath] || "";
        })
        .join("\t");
    });

    return [header, ...rows].join("\n");
  }

  downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
}

export default GenesysApi;
