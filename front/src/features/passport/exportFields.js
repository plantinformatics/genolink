// Fields the TSV export offers. `apiParam` is the Genesys field, or a name
// GenesysApi.generateTSV fills in itself.
export const exportFields = {
  "Accession Number": {
    apiParam: "accessionNumber",
    tsvHeader: "Accession Number",
  },
  "Institute Code": { apiParam: "instituteCode", tsvHeader: "Institute Code" },
  "Holding Institute": {
    apiParam: "institute.fullName",
    tsvHeader: "Holding Institute",
  },
  "Accession Name": { apiParam: "accessionName", tsvHeader: "Accession Name" },
  "Preferred Alias": {
    apiParam: "preferredAlias",
    tsvHeader: "Preferred Alias",
  },
  Pedigree: { apiParam: "ancest", tsvHeader: "Pedigree" },
  "MLS Status": { apiParam: "mlsStatus", tsvHeader: "MLS Status" },
  Aliases: { apiParam: "aliases", tsvHeader: "Aliases" },
  Remarks: { apiParam: "remarks.remark", tsvHeader: "Remarks" },
  Taxonomy: { apiParam: "taxonomy.taxonName", tsvHeader: "Taxonomy" },
  "Crop Name": { apiParam: "cropName", tsvHeader: "Crop Name" },
  Genus: { apiParam: "taxonomy.genus", tsvHeader: "Genus" },
  Species: { apiParam: "taxonomy.species", tsvHeader: "Species" },
  Storage: { apiParam: "storage", tsvHeader: "Type of germplasm storage" },
  "Biological status of accession": {
    apiParam: "sampStat",
    tsvHeader: "Biological status of accession",
  },
  "Donor Institute": {
    apiParam: "donorName",
    tsvHeader: "Donor Institute",
  },
  "Provenance of Material": {
    apiParam: "countryOfOrigin.name",
    tsvHeader: "Provenance of Material",
  },
  "Available for Distribution": {
    apiParam: "available",
    tsvHeader: "Available for Distribution",
  },
  "Curation Type": {
    apiParam: "curationType",
    tsvHeader: "Curation Type",
  },
  Region: { apiParam: "region", tsvHeader: "Region" },
  "Sub-Region": { apiParam: "sub-region", tsvHeader: "Sub-Region" },
  "Acquisition Date": {
    apiParam: "acquisitionDate",
    tsvHeader: "Acquisition Date",
  },
  DOI: { apiParam: "doi", tsvHeader: "DOI" },
  "Dataset DOI": { apiParam: "datasetDoi", tsvHeader: "Dataset DOI" },
  Subsets: { apiParam: "subsets.title", tsvHeader: "Subsets" },
  "Last Updated": { apiParam: "lastModifiedDate", tsvHeader: "Last Updated" },
  "Genotype Status": { apiParam: "status", tsvHeader: "Genotype Status" },
  GenotypeID: { apiParam: "GenotypeID", tsvHeader: "GenotypeID" },
  "Country Code": {
    apiParam: "countryOfOrigin.codeNum",
    tsvHeader: "Country Code",
  },
  "PDCI Score": {
    apiParam: "pdci.score",
    tsvHeader: "PDCI Score",
  },
};
