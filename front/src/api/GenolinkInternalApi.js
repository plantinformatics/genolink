import BaseApi from "./BaseApi";
import { BASE_PATH } from "../config/basePath";

class GenolinkInternalApi extends BaseApi {
  async fetchGenotypeRecords(accessions) {
    const { rows } = await this.post(
      `${BASE_PATH}/api/internalApi/genotype-records`,
      { accessions },
    );
    return Array.isArray(rows) ? rows : [];
  }

  /** Accession numbers for the given genotype IDs. */
  async genotypeIdMapping(genotypeIds) {
    return this.post(`${BASE_PATH}/api/internalApi/mapGenotypIdToAccession`, {
      genotypeIds,
    });
  }

  /** Accession numbers for the given preferred aliases. */
  async preferredAliasMapping(preferredAliases) {
    return this.post(
      `${BASE_PATH}/api/internalApi/mapPreferredAliasToAccession`,
      { preferredAliases },
    );
  }

  async fetchDatasetInfoForAccessions(accessions) {
    try {
      const cleanedAccessions = [
        ...new Set(
          (Array.isArray(accessions) ? accessions : [])
            .filter((accession) => typeof accession === "string")
            .map((accession) => accession.trim())
            .filter(Boolean),
        ),
      ];

      if (cleanedAccessions.length === 0) {
        return {};
      }

      const batchSize = 5000;
      const datasetInfoMapping = {};

      for (let i = 0; i < cleanedAccessions.length; i += batchSize) {
        const chunk = cleanedAccessions.slice(i, i + batchSize);
        const response = await this.post(
          `${BASE_PATH}/api/internalApi/accession-dataset-info`,
          {
            accessions: chunk,
          },
        );

        Object.assign(datasetInfoMapping, response);
      }

      return datasetInfoMapping;
    } catch (error) {
      console.error("Error fetching dataset DOI metadata:", error);
      return {};
    }
  }

  async fetchPreferredAliasesForAccessions(accessions) {
    try {
      const cleanedAccessions = [
        ...new Set(
          (Array.isArray(accessions) ? accessions : [])
            .filter((accession) => typeof accession === "string")
            .map((accession) => accession.trim())
            .filter(Boolean),
        ),
      ];

      if (cleanedAccessions.length === 0) {
        return {};
      }

      const batchSize = 5000;
      const preferredAliases = {};

      for (let i = 0; i < cleanedAccessions.length; i += batchSize) {
        const chunk = cleanedAccessions.slice(i, i + batchSize);
        const response = await this.post(
          `${BASE_PATH}/api/internalApi/accession-preferred-aliases`,
          { accessions: chunk },
        );

        Object.assign(preferredAliases, response);
      }

      return preferredAliases;
    } catch (error) {
      console.error("Error fetching preferred aliases:", error);
      return {};
    }
  }
}

export default GenolinkInternalApi;
