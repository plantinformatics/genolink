const initialState = {
  isSubmit: false,
  searchResults: {},
  instituteCheckedBoxes: [],
  cropCheckedBoxes: [],
  genusCheckedBoxes: [],
  genusSpeciesCheckedBoxes: [],
  speciesCheckedBoxes: [],
  originOfMaterialCheckedBoxes: [],
  historicalAccessionsCheckedBoxes: ["false"],
  donorCodeCheckedBoxes: [],
  sampStatCheckedBoxes: [],
  germplasmStorageCheckedBoxes: [],
  availibilityCheckedBoxes: [],
  curationTypeCheckedBoxes: [],
  instituteCode: [],
  cropList: [],
  genusList: [],
  genusSpeciesList: [],
  speciesList: [],
  originOfMaterialList: [],
  historicalAccessionsList: [],
  donorCodeList: [],
  sampStatList: [],
  germplasmStorageList: [],
  availibilityList: [],
  curationTypeList: [],
  resetTrigger: false,
  passportCurrentPage: 0,
  accessionNumbers: [],
  genotypeIds: [],
  preferredAliases: [],
  totalAccessions: 0,
  totalPreGenotypedAccessions: 0,
  creationStartDate: null,
  creationEndDate: null,
  acquisitionStartDate: null,
  acquisitionEndDate: null,
  checkedAccessions: {},
  checkedAccessionNames: {},
  platform: "Gigwa",
  activeFilters: [],
  wildSearchValue: "",
  accessionNameSearchValue: "",
  aliasSearchMode: "sw",
  subsets: [],
  metadataSelectedColumns: null,
  metadataExpandedColumnIds: [],
};

const rootReducer = (state = initialState, action) => {
  switch (action.type) {
    case "SET_CHECKED_ACCESSION_NAMES":
      return {
        ...state,
        checkedAccessionNames: action.payload,
      };
    case "SET_CHECKED_ACCESSIONS":
      return {
        ...state,
        checkedAccessions: action.payload,
      };
    case "SET_IS_SUBMIT":
      return {
        ...state,
        isSubmit: action.payload,
      };

    case "SET_SEARCH_RESULTS":
      return {
        ...state,
        searchResults: action.payload,
      };

    case "SET_INSTITUTE_CHECKED_BOXES":
      return {
        ...state,
        instituteCheckedBoxes: action.payload,
      };
    case "SET_CROP_CHECKED_BOXES":
      return {
        ...state,
        cropCheckedBoxes: action.payload,
      };
    case "SET_GENUS_CHECKED_BOXES":
      return {
        ...state,
        genusCheckedBoxes: action.payload,
      };
    case "SET_GENUS_SPECIES_CHECKED_BOXES":
      return {
        ...state,
        genusSpeciesCheckedBoxes: action.payload,
      };
    case "SET_SPECIES_CHECKED_BOXES":
      return {
        ...state,
        speciesCheckedBoxes: action.payload,
      };
    case "SET_ORIGIN_OF_MATERIAL_CHECKED_BOXES":
      return {
        ...state,
        originOfMaterialCheckedBoxes: action.payload,
      };
    case "SET_HISTORICAL_ACCESSIONS_CHECKED_BOXES":
      return {
        ...state,
        historicalAccessionsCheckedBoxes: action.payload,
      };
    case "SET_DONOR_CODE_CHECKED_BOXES":
      return {
        ...state,
        donorCodeCheckedBoxes: action.payload,
      };
    case "SET_SAMP_STAT_CHECKED_BOXES":
      return {
        ...state,
        sampStatCheckedBoxes: action.payload,
      };
    case "SET_GERMPLASM_STORAGE_CHECKED_BOXES":
      return {
        ...state,
        germplasmStorageCheckedBoxes: action.payload,
      };
    case "SET_AVAILIBILITY_CHECKED_BOXES":
      return {
        ...state,
        availibilityCheckedBoxes: action.payload,
      };
    case "SET_CURATION_TYPE_CHECKED_BOXES":
      return {
        ...state,
        curationTypeCheckedBoxes: action.payload,
      };
    case "SET_INSTITUTE_CODE":
      return {
        ...state,
        instituteCode: action.payload,
      };
    case "SET_CROP_LIST":
      return {
        ...state,
        cropList: action.payload,
      };
    case "SET_GENUS_LIST":
      return {
        ...state,
        genusList: action.payload,
      };
    case "SET_GENUS_SPECIES_LIST":
      return {
        ...state,
        genusSpeciesList: action.payload,
      };
    case "SET_SPECIES_LIST":
      return {
        ...state,
        speciesList: action.payload,
      };

    case "SET_ORIGIN_OF_MATERIAL_LIST":
      return {
        ...state,
        originOfMaterialList: action.payload,
      };
    case "SET_HISTORICAL_ACCESSIONS_LIST":
      return {
        ...state,
        historicalAccessionsList: action.payload,
      };
    case "SET_DONOR_CODE_LIST":
      return {
        ...state,
        donorCodeList: action.payload,
      };
    case "SET_SAMP_STAT_LIST":
      return {
        ...state,
        sampStatList: action.payload,
      };
    case "SET_GERMPLASM_STORAGE_LIST":
      return {
        ...state,
        germplasmStorageList: action.payload,
      };
    case "SET_AVAILIBILITY_LIST":
      return {
        ...state,
        availibilityList: action.payload,
      };
    case "SET_CURATION_TYPE_LIST":
      return {
        ...state,
        curationTypeList: action.payload,
      };
    case "SET_RESET_TRIGGER":
      return {
        ...state,
        resetTrigger: action.payload,
      };
    case "SET_PASSPORT_CURRENT_PAGE ":
      return {
        ...state,
        passportCurrentPage: action.payload,
      };
    case "SET_ACCESSION_NUMBERS":
      return {
        ...state,
        accessionNumbers: action.payload,
      };
    case "SET_GENOTYPE_IDS":
      return {
        ...state,
        genotypeIds: action.payload,
      };
    case "SET_PREFERRED_ALIASES":
      return {
        ...state,
        preferredAliases: action.payload,
      };
    case "SET_TOTAL_ACCESSIONS":
      return {
        ...state,
        totalAccessions: action.payload,
      };
    case "SET_TOTAL_PRE_GENOTYPED_ACCESSIONS":
      return {
        ...state,
        totalPreGenotypedAccessions: action.payload,
      };
    case "SET_CREATION_START_DATE":
      return {
        ...state,
        creationStartDate: action.payload,
      };
    case "SET_CREATION_END_DATE":
      return {
        ...state,
        creationEndDate: action.payload,
      };
    case "SET_ACQUISITION_START_DATE":
      return {
        ...state,
        acquisitionStartDate: action.payload,
      };
    case "SET_ACQUISITION_END_DATE":
      return {
        ...state,
        acquisitionEndDate: action.payload,
      };
    case "SET_PLATFORM":
      return {
        ...state,
        platform: action.payload,
      };
    case "SET_ACTIVE_FILTERS":
      return {
        ...state,
        activeFilters: action.payload,
      };
    case "SET_WILD_SEARCH_VALUE":
      return {
        ...state,
        wildSearchValue: action.payload,
      };
    case "SET_ACCESSION_NAME_SEARCH_VALUE":
      return {
        ...state,
        accessionNameSearchValue: action.payload,
      };
    case "SET_ALIAS_SEARCH_MODE":
      return {
        ...state,
        aliasSearchMode: action.payload,
      };
    case "SET_SUBSETS":
      return {
        ...state,
        subsets: action.payload,
      };
    case "SET_METADATA_SELECTED_COLUMNS":
      return {
        ...state,
        metadataSelectedColumns: action.payload,
      };
    case "TOGGLE_METADATA_EXPANDED_COLUMN": {
      const expandedColumnIds = state.metadataExpandedColumnIds || [];
      const isExpanded = expandedColumnIds.includes(action.payload);

      return {
        ...state,
        metadataExpandedColumnIds: isExpanded
          ? expandedColumnIds.filter(
              (columnId) => columnId !== action.payload,
            )
          : [...expandedColumnIds, action.payload],
      };
    }
    default:
      return state;
  }
};

export default rootReducer;
