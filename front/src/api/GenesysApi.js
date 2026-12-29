import BaseApi from "./BaseApi";
import {
  defaultInstituteCodes,
  genotypeMappingSource,
} from "../config/apiConfig";
import { BASE_PATH } from "../config/basePath";
import { genolinkInternalApi } from "../pages/Home";
import country2Region from "shared-data/Country2Region.json";
import { normaliseGigwaBaseUrl } from "../utils/gigwaServerUrl";
import { PASSPORT_PAGE_SIZE } from "../config/paging";
import GenotypeRecordStore from "./GenotypeRecordStore";

import {
  setInstituteCheckedBoxes,
  setActiveFilters,
  setSearchResults,
  setInstituteCode,
  setCropList,
  setGenusList,
  setGenusSpeciesList,
  setSpeciesList,
  setOriginOfMaterialList,
  setHistoricalAccessionsList,
  setDonorCodeList,
  setSampStatList,
  setGermplasmStorageList,
  setAvailibilityList,
  setCurationTypeList,
  setTotalAccessions,
  setTotalPreGenotypedAccessions,
  setPassportCurrentPage,
  setResetTrigger,
  setPreferredAliases,
} from "../redux/passport/passportActions";
import { buildGenesysSelect } from "../components/metadata/MetadataColumns";
import { germplasmStorageMapping } from "../components/metadata/filters/MultiSelectFilter";

const GENESYS_API_BASE = `${BASE_PATH}/api/genesys`;

// Asks the server to restrict the result to genotyped accessions. Pages after
// the first use the returned filterCode and do not repeat it.
const genotypedParam = (hasGenotype) => (hasGenotype ? "&genotyped=1" : "");

class GenesysApi extends BaseApi {
  constructor() {
    super();
    this.accessionServerUrlMap = new Map();
    this.genotypeRecords = new GenotypeRecordStore(
      (accessions) => genolinkInternalApi.fetchGenotypeRecords(accessions),
      (rows) => this.addServerUrlsFromRows(rows),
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

  async getDonorInstituteFullName(donorList) {
    if (!donorList || donorList.length === 0) {
      return;
    }

    const endpoint = `${GENESYS_API_BASE}/wiews/decode`;
    const instituteFullNames = await this.post(endpoint, donorList);
    return instituteFullNames;
  }

  async getGenesysSubsets(body) {
    const endpoint = `${GENESYS_API_BASE}/subset/filter`;
    const limit = 200;
    const allSubsets = [];

    const fetchPage = async (page) => {
      const query = `${endpoint}?l=${limit}&p=${page}`;

      const response = await this.post(query, body);

      const subsets = response.content.map((subset) => ({
        title: subset.title,
        uuid: subset.uuid,
      }));

      return {
        subsets,
        totalPages: response.totalPages,
      };
    };

    const firstResponse = await fetchPage(0);
    allSubsets.push(...firstResponse.subsets);
    const totalPages = firstResponse.totalPages;

    const pagesToFetch = [];
    for (let page = 1; page < totalPages; page++) {
      pagesToFetch.push(fetchPage(page));
    }

    const allPageResults = await Promise.all(pagesToFetch);

    allPageResults.forEach((pageResult) =>
      allSubsets.push(...pageResult.subsets),
    );

    return allSubsets;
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

  async fetchInitialFilterData(
    dispatch,
    userInput = " ",
    isReset = false,
    accessionNumbers = [],
    preparedBody = null,
    hasGenotype = false,
  ) {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const filterMode = urlParams.get("filterMode");
      const genotypeIds = urlParams.get("genotypeIds");
      const preferredAliases = urlParams.get("preferredAliases");

      let body;
      if (!isReset && !filterMode && !genotypeIds && !preferredAliases) {
        body = {
          _text: userInput,
          institute: {
            code: [...defaultInstituteCodes],
          },
        };
        dispatch(setInstituteCheckedBoxes([...defaultInstituteCodes]));
        dispatch(
          setActiveFilters([
            { type: "Institute Code", value: [...defaultInstituteCodes] },
            { type: "Historical Accessions", value: "No" },
          ]),
        );
      } else if (!isReset && filterMode && genotypeIds) {
        body = {
          _text: userInput,
          accessionNumbers:
            accessionNumbers.length > 0 ? accessionNumbers : ["__INVALID__"],
        };
        dispatch(
          setActiveFilters([
            { type: "Genotype Ids", value: genotypeIds.split(",") },
            { type: "Historical Accessions", value: "No" },
          ]),
        );
      } else if (!isReset && filterMode && preferredAliases) {
        const aliases = preferredAliases.split(",");
        body = {
          _text: userInput,
          accessionNumbers:
            accessionNumbers.length > 0 ? accessionNumbers : ["__INVALID__"],
        };
        dispatch(setPreferredAliases(aliases));
        dispatch(
          setActiveFilters([
            {
              type: "Preferred Aliases",
              value: aliases,
              accessionNumbers,
            },
            { type: "Historical Accessions", value: "No" },
          ]),
        );
      } else {
        body = {
          _text: userInput,
        };
      }

      if (preparedBody) {
        body = preparedBody;
      }

      const limit = 100;
      const endpoint =
        `${GENESYS_API_BASE}/overview?l=${limit}` + genotypedParam(hasGenotype);
      const searchData = await this.post(endpoint, body);

      const codes = this.extractSuggestions(searchData, "institute.code");
      const crops = this.extractSuggestions(searchData, "crop.shortName");
      const genus = this.extractSuggestions(searchData, "taxonomy.genus");
      const genusSpecies = this.extractSuggestions(
        searchData,
        "taxonomy.genusSpecies",
      );
      const species = this.extractSuggestions(searchData, "taxonomy.species");
      const origins = this.extractSuggestions(
        searchData,
        "countryOfOrigin.code3",
      );
      const historicalAccessions = this.extractSuggestions(
        searchData,
        "historic",
      );
      const sampStat = this.extractSuggestions(searchData, "sampStat");
      const germplasmStorage = this.extractSuggestions(searchData, "storage");
      const availibility = this.extractSuggestions(searchData, "available");
      const curationType = this.extractSuggestions(searchData, "curationType");
      const donorCode = this.extractSuggestions(searchData, "donorCode");

      dispatch(setInstituteCode(codes));
      dispatch(setCropList(crops));
      dispatch(setGenusList(genus));
      dispatch(setGenusSpeciesList(genusSpecies));
      dispatch(setSpeciesList(species));
      dispatch(setOriginOfMaterialList(origins));
      dispatch(setHistoricalAccessionsList(historicalAccessions));
      dispatch(setDonorCodeList(donorCode));
      dispatch(setSampStatList(sampStat));
      dispatch(setGermplasmStorageList(germplasmStorage));
      dispatch(setAvailibilityList(availibility));
      dispatch(setCurationTypeList(curationType));
      dispatch(setPassportCurrentPage(0));
    } catch (error) {
      console.error("Error fetching initial data:", error);
      throw error;
    }
  }

  async fetchInitialQueryData(
    dispatch,
    userInput = " ",
    isReset = false,
    accessionNumbers = [],
    selectedColumnIds = null,
    preparedBody = null,
    hasGenotype = false,
  ) {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const filterMode = urlParams.get("filterMode");
      const genotypeIds = urlParams.get("genotypeIds");
      const preferredAliases = urlParams.get("preferredAliases");

      let body;
      if (!isReset && !filterMode && !genotypeIds && !preferredAliases) {
        body = {
          _text: userInput,
          institute: {
            code: [...defaultInstituteCodes],
          },
        };
        dispatch(setInstituteCheckedBoxes([...defaultInstituteCodes]));
        dispatch(
          setActiveFilters([
            { type: "Institute Code", value: [...defaultInstituteCodes] },
            { type: "Historical Accessions", value: "No" },
          ]),
        );
      } else if (!isReset && filterMode && genotypeIds) {
        body = {
          _text: userInput,
          accessionNumbers:
            accessionNumbers.length > 0 ? accessionNumbers : ["__INVALID__"],
        };
        dispatch(
          setActiveFilters([
            { type: "Genotype Ids", value: genotypeIds.split(",") },
            { type: "Historical Accessions", value: "No" },
          ]),
        );
      } else if (!isReset && filterMode && preferredAliases) {
        const aliases = preferredAliases.split(",");
        body = {
          _text: userInput,
          accessionNumbers:
            accessionNumbers.length > 0 ? accessionNumbers : ["__INVALID__"],
        };
        dispatch(setPreferredAliases(aliases));
        dispatch(
          setActiveFilters([
            {
              type: "Preferred Aliases",
              value: aliases,
              accessionNumbers,
            },
            { type: "Historical Accessions", value: "No" },
          ]),
        );
      } else {
        body = {
          _text: userInput,
        };
      }

      if (preparedBody) {
        body = preparedBody;
      }

      const select = buildGenesysSelect(selectedColumnIds);
      const endpoint =
        `${GENESYS_API_BASE}/accession/query` +
        `?p=0&l=${PASSPORT_PAGE_SIZE}&select=${encodeURIComponent(select)}` +
        genotypedParam(hasGenotype);
      const searchData = await this.post(endpoint, body);

      dispatch(setSearchResults(searchData.content));
      dispatch(setTotalAccessions(searchData.totalElements));
      dispatch(setPassportCurrentPage(0));
      return { filterCode: searchData.filterCode, body };
    } catch (error) {
      console.error("Error fetching initial data:", error);
      throw error;
    }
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

  async applyFilter(
    filterData,
    dispatch,
    hasGenotype,
    selectedColumnIds = null,
  ) {
    try {
      const select = buildGenesysSelect(selectedColumnIds);
      const endpointQuery =
        `${GENESYS_API_BASE}/accession/query` +
        `?p=0&l=${PASSPORT_PAGE_SIZE}&select=${encodeURIComponent(select)}` +
        genotypedParam(hasGenotype);
      const limit = 100;
      const endpointOverview =
        `${GENESYS_API_BASE}/overview?l=${limit}` + genotypedParam(hasGenotype);

      if (hasGenotype) {
        const [queryData, filterDataResponse] = await Promise.all([
          this.post(endpointQuery, filterData),
          this.post(endpointOverview, filterData),
        ]);

        dispatch(setSearchResults(queryData.content));
        dispatch(setTotalAccessions(queryData.totalElements));
        dispatch(setTotalPreGenotypedAccessions(queryData.totalElements));

        dispatch(
          setInstituteCode(
            this.extractSuggestions(filterDataResponse, "institute.code"),
          ),
        );
        dispatch(
          setCropList(
            this.extractSuggestions(filterDataResponse, "crop.shortName"),
          ),
        );
        dispatch(
          setGenusList(
            this.extractSuggestions(filterDataResponse, "taxonomy.genus"),
          ),
        );
        dispatch(
          setGenusSpeciesList(
            this.extractSuggestions(
              filterDataResponse,
              "taxonomy.genusSpecies",
            ),
          ),
        );
        dispatch(
          setSpeciesList(
            this.extractSuggestions(filterDataResponse, "taxonomy.species"),
          ),
        );
        dispatch(
          setOriginOfMaterialList(
            this.extractSuggestions(
              filterDataResponse,
              "countryOfOrigin.code3",
            ),
          ),
        );
        dispatch(
          setHistoricalAccessionsList(
            this.extractSuggestions(filterDataResponse, "historic"),
          ),
        );
        dispatch(
          setDonorCodeList(
            this.extractSuggestions(filterDataResponse, "donorCode"),
          ),
        );
        dispatch(
          setSampStatList(
            this.extractSuggestions(filterDataResponse, "sampStat"),
          ),
        );
        dispatch(
          setGermplasmStorageList(
            this.extractSuggestions(filterDataResponse, "storage"),
          ),
        );
        dispatch(
          setAvailibilityList(
            this.extractSuggestions(filterDataResponse, "available"),
          ),
        );
        dispatch(
          setCurationTypeList(
            this.extractSuggestions(filterDataResponse, "curationType"),
          ),
        );

        dispatch(setPassportCurrentPage(0));

        return queryData.filterCode;
      } else {
        const [queryData, filterDataResponse] = await Promise.all([
          this.post(endpointQuery, filterData),
          this.post(endpointOverview, filterData),
        ]);

        dispatch(setSearchResults(queryData.content));
        dispatch(setTotalAccessions(queryData.totalElements));
        dispatch(
          setInstituteCode(
            this.extractSuggestions(filterDataResponse, "institute.code"),
          ),
        );
        dispatch(
          setCropList(
            this.extractSuggestions(filterDataResponse, "crop.shortName"),
          ),
        );
        dispatch(
          setGenusList(
            this.extractSuggestions(filterDataResponse, "taxonomy.genus"),
          ),
        );
        dispatch(
          setGenusSpeciesList(
            this.extractSuggestions(
              filterDataResponse,
              "taxonomy.genusSpecies",
            ),
          ),
        );
        dispatch(
          setSpeciesList(
            this.extractSuggestions(filterDataResponse, "taxonomy.species"),
          ),
        );
        dispatch(
          setOriginOfMaterialList(
            this.extractSuggestions(
              filterDataResponse,
              "countryOfOrigin.code3",
            ),
          ),
        );
        dispatch(
          setHistoricalAccessionsList(
            this.extractSuggestions(filterDataResponse, "historic"),
          ),
        );
        dispatch(
          setDonorCodeList(
            this.extractSuggestions(filterDataResponse, "donorCode"),
          ),
        );
        dispatch(
          setSampStatList(
            this.extractSuggestions(filterDataResponse, "sampStat"),
          ),
        );
        dispatch(
          setGermplasmStorageList(
            this.extractSuggestions(filterDataResponse, "storage"),
          ),
        );
        dispatch(
          setCurationTypeList(
            this.extractSuggestions(filterDataResponse, "curationType"),
          ),
        );
        dispatch(setPassportCurrentPage(0));

        return queryData.filterCode;
      }
    } catch (error) {
      console.error("Error applying filter:", error);
      throw error;
    }
  }

  async resetFilter(
    dispatch,
    hasGenotype = false,
    instituteCodes = null,
  ) {
    try {
      const baseBody = {
        _text: " ",
        ...(instituteCodes?.length
          ? { institute: { code: [...instituteCodes] } }
          : {}),
      };
      const [, { filterCode }] = await Promise.all([
        this.fetchInitialFilterData(dispatch, " ", true, [], baseBody, hasGenotype),
        this.fetchInitialQueryData(
          dispatch,
          " ",
          true,
          [],
          null,
          baseBody,
          hasGenotype,
        ),
      ]);
      dispatch(setResetTrigger(true));
      return filterCode;
    } catch (error) {
      console.error("Error resetting filter:", error);
      throw error;
    }
  }

  extractSuggestions(data, field) {
    const container = field === "donorCode" ? data.overview : data.suggestions;

    const terms = container?.[field]?.terms || [];

    return terms
      .map((item) => [item.term, item.count])
      .filter((entry, index, arr) => {
        const [term] = entry;
        return arr.findIndex(([t]) => t === term) === index;
      });
  }

  async fetchMoreResults({
    filterCode,
    passportCurrentPage,
    dispatch,
    searchResults,
    selectedColumnIds = null,
  }) {
    try {
      const select = buildGenesysSelect(selectedColumnIds);

      const endpoint = filterCode
        ? `${GENESYS_API_BASE}/accession/query?f=${filterCode}&p=${
            passportCurrentPage + 1
          }&l=${PASSPORT_PAGE_SIZE}&select=${encodeURIComponent(select)}`
        : `${GENESYS_API_BASE}/accession/query?p=${
            passportCurrentPage + 1
          }&l=${PASSPORT_PAGE_SIZE}&select=${encodeURIComponent(select)}`;

      const response = await this.post(endpoint, {});
      dispatch((thunkDispatch, getState) => {
        // A new search may have replaced the rows this page belongs to.
        if (getState().passport.searchResults !== searchResults) return;

        thunkDispatch(setSearchResults([...searchResults, ...response.content]));
        thunkDispatch(setPassportCurrentPage(passportCurrentPage + 1));
      });
    } catch (error) {
      console.error("Error fetching more data:", error);
      throw error;
    }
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
