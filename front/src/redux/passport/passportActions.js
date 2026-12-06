export const setIsSubmit = (isSubmit) => ({
  type: "SET_IS_SUBMIT",
  payload: isSubmit,
});

export const setSearchResults = (results) => ({
  type: "SET_SEARCH_RESULTS",
  payload: results,
});

export const setInstituteCheckedBoxes = (boxes) => ({
  type: "SET_INSTITUTE_CHECKED_BOXES",
  payload: boxes,
});
export const setCropCheckedBoxes = (boxes) => ({
  type: "SET_CROP_CHECKED_BOXES",
  payload: boxes,
});
export const setGenusCheckedBoxes = (boxes) => ({
  type: "SET_GENUS_CHECKED_BOXES",
  payload: boxes,
});
export const setGenusSpeciesCheckedBoxes = (boxes) => ({
  type: "SET_GENUS_SPECIES_CHECKED_BOXES",
  payload: boxes,
});
export const setSpeciesCheckedBoxes = (boxes) => ({
  type: "SET_SPECIES_CHECKED_BOXES",
  payload: boxes,
});
export const setOriginOfMaterialCheckedBoxes = (boxes) => ({
  type: "SET_ORIGIN_OF_MATERIAL_CHECKED_BOXES",
  payload: boxes,
});
export const setHistoricalAccessionsCheckedBoxes = (boxes) => ({
  type: "SET_HISTORICAL_ACCESSIONS_CHECKED_BOXES",
  payload: boxes,
});
export const setDonorCodeCheckedBoxes = (boxes) => ({
  type: "SET_DONOR_CODE_CHECKED_BOXES",
  payload: boxes,
});
export const setSampStatCheckedBoxes = (boxes) => ({
  type: "SET_SAMP_STAT_CHECKED_BOXES",
  payload: boxes,
});
export const setGermplasmStorageCheckedBoxes = (boxes) => ({
  type: "SET_GERMPLASM_STORAGE_CHECKED_BOXES",
  payload: boxes,
});
export const setAvailibilityCheckedBoxes = (boxes) => ({
  type: "SET_AVAILIBILITY_CHECKED_BOXES",
  payload: boxes,
});
export const setCurationTypeCheckedBoxes = (boxes) => ({
  type: "SET_CURATION_TYPE_CHECKED_BOXES",
  payload: boxes,
});
export const setInstituteCode = (codes) => ({
  type: "SET_INSTITUTE_CODE",
  payload: codes,
});

export const setCropList = (crops) => ({
  type: "SET_CROP_LIST",
  payload: crops,
});

export const setGenusList = (genus) => ({
  type: "SET_GENUS_LIST",
  payload: genus,
});

export const setGenusSpeciesList = (genusSpecies) => ({
  type: "SET_GENUS_SPECIES_LIST",
  payload: genusSpecies,
});

export const setSpeciesList = (species) => ({
  type: "SET_SPECIES_LIST",
  payload: species,
});

export const setOriginOfMaterialList = (origin) => ({
  type: "SET_ORIGIN_OF_MATERIAL_LIST",
  payload: origin,
});

export const setHistoricalAccessionsList = (historic) => ({
  type: "SET_HISTORICAL_ACCESSIONS_LIST",
  payload: historic,
});

export const setDonorCodeList = (origin) => ({
  type: "SET_DONOR_CODE_LIST",
  payload: origin,
});

export const setSampStatList = (stat) => ({
  type: "SET_SAMP_STAT_LIST",
  payload: stat,
});

export const setGermplasmStorageList = (storage) => ({
  type: "SET_GERMPLASM_STORAGE_LIST",
  payload: storage,
});
export const setAvailibilityList = (availibility) => ({
  type: "SET_AVAILIBILITY_LIST",
  payload: availibility,
});
export const setCurationTypeList = (curation) => ({
  type: "SET_CURATION_TYPE_LIST",
  payload: curation,
});
export const setResetTrigger = (isTrigger) => ({
  type: "SET_RESET_TRIGGER",
  payload: isTrigger,
});
export const setPassportCurrentPage = (currentPage) => ({
  type: "SET_PASSPORT_CURRENT_PAGE ",
  payload: currentPage,
});
export const setAccessionNumbers = (accessions) => ({
  type: "SET_ACCESSION_NUMBERS",
  payload: accessions,
});
export const setGenotypeIds = (genotypeIds) => ({
  type: "SET_GENOTYPE_IDS",
  payload: genotypeIds,
});
export const setPreferredAliases = (preferredAliases) => ({
  type: "SET_PREFERRED_ALIASES",
  payload: preferredAliases,
});
export const setTotalAccessions = (totalAccessions) => ({
  type: "SET_TOTAL_ACCESSIONS",
  payload: totalAccessions,
});
export const setTotalPreGenotypedAccessions = (
  totalPreGenotypedAccessions,
) => ({
  type: "SET_TOTAL_PRE_GENOTYPED_ACCESSIONS",
  payload: totalPreGenotypedAccessions,
});
export const setCreationStartDate = (creationStartDate) => ({
  type: "SET_CREATION_START_DATE",
  payload: creationStartDate,
});
export const setCreationEndDate = (creationEndDate) => ({
  type: "SET_CREATION_END_DATE",
  payload: creationEndDate,
});
export const setAcquisitionStartDate = (acquisitionStartDate) => ({
  type: "SET_ACQUISITION_START_DATE",
  payload: acquisitionStartDate,
});
export const setAcquisitionEndDate = (acquisitionEndDate) => ({
  type: "SET_ACQUISITION_END_DATE",
  payload: acquisitionEndDate,
});
export const setCheckedAccessions = (accessions) => ({
  type: "SET_CHECKED_ACCESSIONS",
  payload: accessions,
});
export const setCheckedAccessionNames = (accessionNames) => ({
  type: "SET_CHECKED_ACCESSION_NAMES",
  payload: accessionNames,
});
export const setPlatform = (platform) => ({
  type: "SET_PLATFORM",
  payload: platform,
});
export const setActiveFilters = (activeFilters) => ({
  type: "SET_ACTIVE_FILTERS",
  payload: activeFilters,
});
export const setWildSearchValue = (wildSearchValue) => ({
  type: "SET_WILD_SEARCH_VALUE",
  payload: wildSearchValue,
});
export const setAccessionNameSearchValue = (accessionNameSearchValue) => ({
  type: "SET_ACCESSION_NAME_SEARCH_VALUE",
  payload: accessionNameSearchValue,
});
export const setAliasSearchMode = (aliasSearchMode) => ({
  type: "SET_ALIAS_SEARCH_MODE",
  payload: aliasSearchMode,
});
export const setSubsets = (subsets) => ({
  type: "SET_SUBSETS",
  payload: subsets,
});
export const setMetadataSelectedColumns = (selectedColumnIds) => ({
  type: "SET_METADATA_SELECTED_COLUMNS",
  payload: selectedColumnIds,
});
export const toggleMetadataExpandedColumn = (columnId) => ({
  type: "TOGGLE_METADATA_EXPANDED_COLUMN",
  payload: columnId,
});
