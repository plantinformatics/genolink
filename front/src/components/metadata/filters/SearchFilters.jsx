import { lazy, Suspense, useState, useEffect, useRef } from "react";
import { Tab, Tabs, TabList, TabPanel } from "react-tabs";
import "react-tabs/style/react-tabs.css";
import LoadingComponent from "../../LoadingComponent";
import { useDispatch, useSelector } from "react-redux";
import { FaCircleXmark } from "react-icons/fa6";
import { AiOutlineQuestionCircle } from "react-icons/ai";
import styles from "./SearchFilters.module.css";
import store from "../../../redux/store";
import MetadataFieldsSettings from "../MetadataFieldsSettings";
import { loadSelectedColumnsFromStorage } from "../MetadataColumns";
import { germplasmStorageMapping, sampStatMapping } from "./MultiSelectFilter";
import {
  appSourceUrl,
  appVersionLabel,
} from "../../../config/appVersion";

import {
  setInstituteCheckedBoxes,
  setResetTrigger,
  setAccessionNumbers,
  setGenotypeIds,
  setPreferredAliases,
  setCreationStartDate,
  setCreationEndDate,
  setAcquisitionStartDate,
  setAcquisitionEndDate,
  setCropCheckedBoxes,
  setGenusCheckedBoxes,
  setGenusSpeciesCheckedBoxes,
  setSpeciesCheckedBoxes,
  setOriginOfMaterialCheckedBoxes,
  setHistoricalAccessionsCheckedBoxes,
  setDonorCodeCheckedBoxes,
  setSampStatCheckedBoxes,
  setGermplasmStorageCheckedBoxes,
  setAvailibilityCheckedBoxes,
  setCurationTypeCheckedBoxes,
  setCheckedAccessions,
  setActiveFilters,
  setWildSearchValue,
  setAccessionNameSearchValue,
  setAliasSearchMode,
  setSubsets,
} from "../../../redux/passport/passportActions";

import WildSearchFilter from "./WildSearchFilter";
import AliasSearchFilter from "./AliasSearchFilter";
import MultiSelectFilter from "./MultiSelectFilter";
import HistoricalAccessionsFilter, {
  historicalSelectionsToRequestValue,
} from "./HistoricalAccessionsFilter";
import AccessionFilter from "./AccessionFilter";
import GenotypeIdFilter from "./GenotypeIdFilter";
import PreferredAliasFilter from "./PreferredAliasFilter";
import MetadataSearchResultTable from "../MetadataSearchResultTable";
import DateRangeFilter from "./DateRangeFilter";
import { genesysApi, genolinkInternalApi } from "../../../pages/Home";
import {
  defaultInstituteCodes,
  genotypeFilterDefault,
  genotypeMappingSource,
  searchBackgroundImage,
} from "../../../config/apiConfig";
import { Autocomplete, TextField, Chip, Box } from "@mui/material";

const GenotypeTabLoadError = () => (
  <div className={styles.alertBox}>
    <div role="alert" className={styles.alertMessage}>
      <strong>Error:</strong> Unable to load the genotype tab.
      <br />
      Please check your connection and refresh the page.
    </div>
  </div>
);

const GenotypeExplorer = lazy(() =>
  import("../../genotype/GenotypeExplorer").catch((error) => {
    console.error("Failed to load the genotype tab:", error);
    return { default: GenotypeTabLoadError };
  }),
);

const GENOTYPE_TAB_INDEX = 1;

const parseAliasSearchValues = (value = "", mode) => {
  const values = value
    .split(",")
    .map((alias) => alias.trim())
    .filter(Boolean);

  return mode === "contains" ? values.slice(0, 1) : values;
};

const SearchFilters = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [isResetLoading, setIsResetLoading] = useState(false);
  const [filterCode, setFilterCode] = useState(null);
  const [filterMode, setFilterMode] = useState("Passport Filter");
  const [initialRequestSent, setInitialRequestSent] = useState(false);
  const [initialRequestStatus, setInitialRequestStatus] = useState("pending");
  const [filterBody, setFilterBody] = useState({});
  const [selectedSubsets, setSelectedSubsets] = useState([]);
  const [subsetsTick, setSubsetsTick] = useState(0);
  const [donorNameList, setDonorNameList] = useState([]);
  const [hasGenotype, setHasGenotype] = useState(genotypeFilterDefault);
  const instituteCheckedBoxesRef = useRef([]);
  const cropCheckedBoxesRef = useRef([]);
  const [isInitialMount, setIsInitialMount] = useState(true);
  const [mappingFailed, setMappingFailed] = useState(false);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  // Once opened, the genotype tab stays mounted and keeps its state.
  const [genotypeTabOpened, setGenotypeTabOpened] = useState(false);
  const totalAccessions = useSelector(
    (state) => state.passport.totalAccessions,
  );
  const searchResults = useSelector((state) => state.passport.searchResults);

  const activeFilters = useSelector((state) => state.passport.activeFilters);

  const wildSearchValue = useSelector(
    (state) => state.passport.wildSearchValue,
  );
  const accessionNameSearchValue = useSelector(
    (state) => state.passport.accessionNameSearchValue,
  );
  const aliasSearchMode = useSelector(
    (state) => state.passport.aliasSearchMode,
  );

  const instituteCode = useSelector((state) => state.passport.instituteCode);
  const subsets = useSelector((state) => state.passport.subsets);

  const resetTrigger = useSelector((state) => state.passport.resetTrigger);
  const accessionNumbers = useSelector(
    (state) => state.passport.accessionNumbers,
  );
  const genotypeIds = useSelector((state) => state.passport.genotypeIds);
  const preferredAliases = useSelector(
    (state) => state.passport.preferredAliases,
  );
  const creationStartDate = useSelector(
    (state) => state.passport.creationStartDate,
  );
  const creationEndDate = useSelector(
    (state) => state.passport.creationEndDate,
  );
  const acquisitionStartDate = useSelector(
    (state) => state.passport.acquisitionStartDate,
  );
  const acquisitionEndDate = useSelector(
    (state) => state.passport.acquisitionEndDate,
  );
  const cropList = useSelector((state) => state.passport.cropList);
  const genusList = useSelector((state) => state.passport.genusList);
  const genusSpeciesList = useSelector(
    (state) => state.passport.genusSpeciesList,
  );
  const speciesList = useSelector((state) => state.passport.speciesList);
  const originOfMaterialList = useSelector(
    (state) => state.passport.originOfMaterialList,
  );
  const historicalAccessionsList = useSelector(
    (state) => state.passport.historicalAccessionsList,
  );
  const donorCodeList = useSelector((state) => state.passport.donorCodeList);
  const sampStatList = useSelector((state) => state.passport.sampStatList);
  const germplasmStorageList = useSelector(
    (state) => state.passport.germplasmStorageList,
  );
  const availibilityList = useSelector(
    (state) => state.passport.availibilityList,
  );
  const curationTypeList = useSelector(
    (state) => state.passport.curationTypeList,
  );

  const selectedColumnIds = useSelector(
    (s) => s.passport.metadataSelectedColumns,
  );

  const dispatch = useDispatch();

  useEffect(() => {
    if (!isFilterPanelOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setIsFilterPanelOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isFilterPanelOpen]);

  const selectedUUIDs = selectedSubsets.map((item) => item.uuid);

  const cleanGenotypeIds = (ids = []) => {
    if (!Array.isArray(ids)) {
      return [];
    }

    return [
      ...new Set(
        ids
          .filter((id) => typeof id === "string")
          .map((id) => id.replace(/"/g, "").trim())
          .filter(Boolean),
      ),
    ];
  };

  const mapGenotypeIdsUsingInternalDb = async (ids = []) => {
    const cleanedIds = cleanGenotypeIds(ids);

    if (cleanedIds.length === 0) {
      return [];
    }

    try {
      const mappedAccessions =
        await genolinkInternalApi.genotypeIdMapping(cleanedIds);

      return Array.isArray(mappedAccessions)
        ? mappedAccessions.map((acc) =>
            acc.replace(/"/g, "").trim().toUpperCase(),
          )
        : [];
    } catch (error) {
      console.warn("Internal genotypeId mapping failed:", error);
      return [];
    }
  };

  const mapPreferredAliasesUsingInternalDb = async (aliases = []) => {
    const cleanedAliases = cleanGenotypeIds(aliases);

    if (cleanedAliases.length === 0) return [];

    try {
      const mappedAccessions =
        await genolinkInternalApi.preferredAliasMapping(cleanedAliases);

      return Array.isArray(mappedAccessions)
        ? mappedAccessions.map((accession) =>
            accession.replace(/"/g, "").trim().toUpperCase(),
          )
        : [];
    } catch (error) {
      console.warn("Internal preferredAlias mapping failed:", error);
      return [];
    }
  };

  const shouldUseInternalGenotypeIdMapping = () => {
    return (
      genotypeMappingSource === "internal" ||
      genotypeMappingSource === "hybrid_internal_first" ||
      genotypeMappingSource === "hybrid_genesys_first"
    );
  };

  const shouldPassGenotypeIdsToGenesys = () => {
    return (
      genotypeMappingSource === "genesys" ||
      genotypeMappingSource === "hybrid_internal_first" ||
      genotypeMappingSource === "hybrid_genesys_first"
    );
  };

  useEffect(() => {
    const fetchSubsets = async () => {
      try {
        const body = {
          _text: wildSearchValue && wildSearchValue.trim(),
          ...(accessionNameSearchValue && {
            aliases: {
              [aliasSearchMode]: parseAliasSearchValues(
                accessionNameSearchValue,
                aliasSearchMode,
              ),
            },
          }),
          institute:
            !isInitialMount || instituteCheckedBoxesRef.current.length > 0
              ? { code: instituteCheckedBoxesRef.current }
              : { code: [...defaultInstituteCodes] },
          crops:
            cropCheckedBoxesRef.current.length > 0
              ? cropCheckedBoxesRef.current
              : [],
        };

        const response = await genesysApi.getGenesysSubsets(body);
        dispatch(setSubsets(response));
      } catch (err) {
        console.error("Failed to load subsets:", err);
      }
    };

    fetchSubsets();

    if (isInitialMount) setIsInitialMount(false);
  }, [
    wildSearchValue,
    accessionNameSearchValue,
    aliasSearchMode,
    subsetsTick,
  ]);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const filterMode = urlParams.get("filterMode");
        const genotypeIdsParam = urlParams.get("genotypeIds");
        const preferredAliasesParam = urlParams.get("preferredAliases");

        let accessionNums = [];

        if (filterMode === "GenotypeId Filter" && genotypeIdsParam) {
          const genotypeIdList = cleanGenotypeIds(genotypeIdsParam.split(","));

          setFilterMode(filterMode);

          if (shouldUseInternalGenotypeIdMapping()) {
            accessionNums = await mapGenotypeIdsUsingInternalDb(genotypeIdList);
          }

          if (
            genotypeMappingSource === "internal" &&
            (!accessionNums || accessionNums.length === 0)
          ) {
            setMappingFailed(true);
          } else {
            setMappingFailed(false);
          }
        }

        if (filterMode === "PreferredAlias Filter" && preferredAliasesParam) {
          const aliases = cleanGenotypeIds(preferredAliasesParam.split(","));
          setFilterMode(filterMode);
          dispatch(setPreferredAliases(aliases));
          accessionNums = await mapPreferredAliasesUsingInternalDb(aliases);
          setMappingFailed(accessionNums.length === 0);
        }

        let baseBody = { _text: " " };
        if (!filterMode && !genotypeIdsParam && !preferredAliasesParam) {
          baseBody.institute = { code: [...defaultInstituteCodes] };
        } else if (
          filterMode &&
          (genotypeIdsParam || preferredAliasesParam)
        ) {
          baseBody.accessionNumbers =
            accessionNums.length > 0 ? accessionNums : ["__INVALID__"];
        }

        const [_, { filterCode, body }] = await Promise.all([
          genesysApi.fetchInitialFilterData(
            dispatch,
            " ",
            false,
            accessionNums,
            baseBody,
            genotypeFilterDefault,
          ),
          genesysApi.fetchInitialQueryData(
            dispatch,
            " ",
            false,
            accessionNums,
            // Redux gets the saved columns only after this first effect runs.
            loadSelectedColumnsFromStorage(),
            baseBody,
            genotypeFilterDefault,
          ),
        ]);

        setFilterCode(filterCode);
        setFilterBody(body);
        if (genotypeFilterDefault) {
          const currentFilters = store.getState().passport.activeFilters;
          dispatch(
            setActiveFilters([
              ...currentFilters.filter(
                (filter) => filter.type !== "Genotype Filter",
              ),
              { type: "Genotype Filter", value: "On" },
            ]),
          );
        }
        setInitialRequestSent(true);
        setInitialRequestStatus("success");
      } catch (error) {
        console.error("Error fetching initial data:", error);
        setInitialRequestStatus("error");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [dispatch]);
  const removeFilter = (filterToRemove) => {
    switch (filterToRemove.type) {
      case "Text":
        dispatch(setWildSearchValue(""));
        break;
      case "Alias Search":
        dispatch(setAccessionNameSearchValue(""));
        break;
      case "Accession Numbers":
        dispatch(setAccessionNumbers([]));
        break;
      case "Genotype Ids":
        dispatch(setGenotypeIds([]));
        break;
      case "Preferred Aliases":
        dispatch(setPreferredAliases([]));
        break;
      case "Genotype Filter":
        setHasGenotype(false);
        break;
      case "Institute Code":
        dispatch(setInstituteCheckedBoxes([]));
        break;
      case "Creation Start Date":
        dispatch(setCreationStartDate(null));
        break;
      case "Creation End Date":
        dispatch(setCreationEndDate(null));
        break;
      case "Acquisition Start Date":
        dispatch(setAcquisitionStartDate(null));
        break;
      case "Acquisition End Date":
        dispatch(setAcquisitionEndDate(null));
        break;
      case "Crop":
        dispatch(setCropCheckedBoxes([]));
        break;
      case "Genus":
        dispatch(setGenusCheckedBoxes([]));
        break;
      case "Genus Species":
        dispatch(setGenusSpeciesCheckedBoxes([]));
        break;
      case "Species":
        dispatch(setSpeciesCheckedBoxes([]));
        break;
      case "Origin of Material":
        dispatch(setOriginOfMaterialCheckedBoxes([]));
        break;
      case "Historical Accessions":
        dispatch(setHistoricalAccessionsCheckedBoxes(["true", "false"]));
        break;
      case "Donor Code":
        dispatch(setDonorCodeCheckedBoxes([]));
        break;
      case "Biological Status":
        dispatch(setSampStatCheckedBoxes([]));
        break;
      case "Germplasm Storage":
        dispatch(setGermplasmStorageCheckedBoxes([]));
        break;
      case "Availibility":
        dispatch(setAvailibilityCheckedBoxes([]));
        break;
      case "Curation Type":
        dispatch(setCurationTypeCheckedBoxes([]));
        break;
      case "Subsets":
        setSelectedSubsets([]);
        break;
      default:
        break;
    }

    dispatch(
      setActiveFilters(
        activeFilters.filter((filter) => filter !== filterToRemove),
      ),
    );

    let updatedBody = {};
    activeFilters
      .filter((filter) => filter !== filterToRemove)
      .forEach((filter) => {
        switch (filter.type) {
          case "Text":
            updatedBody._text = filter.value;
            break;
          case "Alias Search":
            updatedBody.aliases = {
              [filter.operator]: parseAliasSearchValues(
                filter.value,
                filter.operator,
              ),
            };
            break;
          case "Accession Numbers":
            updatedBody.accessionNumbers = filter.value;
            break;
          case "Genotype Ids":
            updatedBody.genotypeIds = filter.value;
            break;
          case "Preferred Aliases":
            updatedBody.accessionNumbers = filter.accessionNumbers || [];
            break;
          case "Institute Code":
            updatedBody.institute = { code: filter.value };
            break;
          case "Start Date":
            updatedBody.createdDate = {
              ...updatedBody.createdDate,
              ge: filter.value,
            };
            break;
          case "End Date":
            updatedBody.createdDate = {
              ...updatedBody.createdDate,
              le: filter.value,
            };
            break;
          case "Crop":
            updatedBody.crop = filter.value;
            break;
          case "Genus":
            updatedBody.taxonomy = { genus: filter.value };
            break;
          case "Genus Species":
            updatedBody.taxonomy = {
              ...updatedBody.taxonomy,
              genusSpecies: filter.value,
            };
            break;
          case "Species":
            updatedBody.taxonomy = {
              ...updatedBody.taxonomy,
              species: filter.value,
            };
            break;
          case "Origin of Material":
            updatedBody.countryOfOrigin = { code3: filter.value };
            break;
          case "Historical Accessions":
            updatedBody.historic =
              filter.value === "Yes, No" ? null : filter.value === "Yes";
            break;
          case "Biological Status":
            updatedBody.sampStat = filter.value;
            break;
          case "Germplasm Storage":
            updatedBody.storage = filter.value;
            break;
          case "Subsets":
            updatedBody.subsets = filter.value;
            break;
          default:
            break;
        }
      });

    setFilterBody(updatedBody);
  };

  const handleChange = () => {
    setHasGenotype(!hasGenotype);
  };
  const handleSearch = async (
    userInput = "",
    overrideSelectedColumns = null,
  ) => {
    setSubsetsTick((t) => t + 1);
    const columnsToUse = overrideSelectedColumns || selectedColumnIds;
    const state = store.getState();
    const {
      instituteCheckedBoxes,
      cropCheckedBoxes,
      genusCheckedBoxes,
      genusSpeciesCheckedBoxes,
      speciesCheckedBoxes,
      originOfMaterialCheckedBoxes,
      historicalAccessionsCheckedBoxes,
      donorCodeCheckedBoxes,
      sampStatCheckedBoxes,
      germplasmStorageCheckedBoxes,
      availibilityCheckedBoxes,
      curationTypeCheckedBoxes,
    } = state.passport;

    instituteCheckedBoxesRef.current = instituteCheckedBoxes;
    cropCheckedBoxesRef.current = cropCheckedBoxes;

    let accessionNums1;
    let preferredAliasAccessions;

    const cleanedGenotypeIds = cleanGenotypeIds(genotypeIds);

    if (cleanedGenotypeIds.length > 0 && shouldUseInternalGenotypeIdMapping()) {
      accessionNums1 = await mapGenotypeIdsUsingInternalDb(cleanedGenotypeIds);
    }

    const cleanedPreferredAliases = cleanGenotypeIds(preferredAliases);
    if (cleanedPreferredAliases.length > 0) {
      preferredAliasAccessions =
        await mapPreferredAliasesUsingInternalDb(cleanedPreferredAliases);
    }

    let sets = [];
    if (accessionNumbers.length > 0)
      sets.push(
        new Set(
          accessionNumbers.map((acc) =>
            acc.replace(/"/g, "").trim().toUpperCase(),
          ),
        ),
      );
    if (accessionNums1 && accessionNums1.length > 0)
      sets.push(new Set(accessionNums1));
    if (cleanedPreferredAliases.length > 0) {
      sets.push(new Set(preferredAliasAccessions || []));
    }

    let commonAccessions = [];

    if (sets.length > 0) {
      commonAccessions = [
        ...sets.reduce((a, b) => new Set([...a].filter((x) => b.has(x)))),
      ];
    }

    if (sets.length === 0) {
      commonAccessions = [];
    } else if (commonAccessions.length === 0) {
      commonAccessions = ["Empty"];
    }

    dispatch(setResetTrigger(false));
    dispatch(setCheckedAccessions({}));
    setIsLoading(true);
    const body = {
      ...filterBody,

      _text: userInput || (wildSearchValue && wildSearchValue.trim()),

      aliases: accessionNameSearchValue
        ? {
            [aliasSearchMode]: parseAliasSearchValues(
              accessionNameSearchValue,
              aliasSearchMode,
            ),
          }
        : {},

      accessionNumbers: [...commonAccessions],

      institute:
        instituteCheckedBoxes.length > 0 ? { code: instituteCheckedBoxes } : [],

      createdDate: {
        ...(creationStartDate !== null ? { ge: creationStartDate } : {}),
        ...(creationEndDate !== null ? { le: creationEndDate } : {}),
      },
      acquisitionDate: {
        ...(acquisitionStartDate !== null ? { ge: acquisitionStartDate } : {}),
        ...(acquisitionEndDate !== null ? { le: acquisitionEndDate } : {}),
      },

      crop: cropCheckedBoxes.length > 0 ? cropCheckedBoxes : [],

      taxonomy: {
        ...(genusCheckedBoxes.length > 0 && { genus: genusCheckedBoxes }),
        ...(genusSpeciesCheckedBoxes.length > 0 && {
          genusSpecies: genusSpeciesCheckedBoxes,
        }),
        ...(speciesCheckedBoxes.length > 0 && { species: speciesCheckedBoxes }),
      },

      countryOfOrigin:
        originOfMaterialCheckedBoxes.length > 0
          ? { code3: originOfMaterialCheckedBoxes }
          : {},
      historic: historicalSelectionsToRequestValue(
        historicalAccessionsCheckedBoxes,
      ),
      donorCode: donorCodeCheckedBoxes.length > 0 ? donorCodeCheckedBoxes : [],
      sampStat: sampStatCheckedBoxes.length > 0 ? sampStatCheckedBoxes : [],

      storage:
        germplasmStorageCheckedBoxes.length > 0
          ? germplasmStorageCheckedBoxes
          : [],
      available:
        availibilityCheckedBoxes.length > 0 ? availibilityCheckedBoxes[0] : "",
      curationType:
        curationTypeCheckedBoxes.length > 0 ? curationTypeCheckedBoxes : [],
    };

    if (selectedUUIDs.length > 0) {
      body.subsets = selectedUUIDs;
    }

    Object.keys(body).forEach((key) => {
      if (
        body[key] === undefined ||
        (body[key] !== null &&
          typeof body[key] === "object" &&
          !Object.keys(body[key]).length)
      ) {
        delete body[key];
      }
    });

    try {
      const filterCode = await genesysApi.applyFilter(
        body,
        dispatch,
        hasGenotype,
        columnsToUse,
      );

      setFilterCode(filterCode);
      setIsLoading(false);
      // setIsFilterApplied(true);

      const newFilters = [];
      if (userInput) newFilters.push({ type: "Text", value: userInput });
      if (accessionNameSearchValue)
        newFilters.push({
          type: "Alias Search",
          value: accessionNameSearchValue,
          operator: aliasSearchMode,
        });
      if (accessionNumbers.length > 0)
        newFilters.push({ type: "Accession Numbers", value: accessionNumbers });
      if (genotypeIds.length > 0)
        newFilters.push({ type: "Genotype Ids", value: genotypeIds });
      if (preferredAliases.length > 0)
        newFilters.push({
          type: "Preferred Aliases",
          value: preferredAliases,
          accessionNumbers: preferredAliasAccessions,
        });
      if (hasGenotype)
        newFilters.push({ type: "Genotype Filter", value: "On" });
      if (instituteCheckedBoxes.length > 0)
        newFilters.push({
          type: "Institute Code",
          value: instituteCheckedBoxes,
        });
      if (creationStartDate)
        newFilters.push({
          type: "Creation Start Date",
          value: creationStartDate,
        });
      if (creationEndDate)
        newFilters.push({ type: "Creation End Date", value: creationEndDate });
      if (acquisitionStartDate)
        newFilters.push({
          type: "Acquisition Start Date",
          value: acquisitionStartDate,
        });
      if (acquisitionEndDate)
        newFilters.push({
          type: "Acquisition End Date",
          value: acquisitionEndDate,
        });
      if (cropCheckedBoxes.length > 0)
        newFilters.push({ type: "Crop", value: cropCheckedBoxes });
      if (genusCheckedBoxes.length > 0) {
        newFilters.push({ type: "Genus", value: genusCheckedBoxes });
      }
      if (genusSpeciesCheckedBoxes.length > 0) {
        newFilters.push({
          type: "Genus Species",
          value: genusSpeciesCheckedBoxes,
        });
      }
      if (speciesCheckedBoxes.length > 0) {
        newFilters.push({ type: "Species", value: speciesCheckedBoxes });
      }
      if (originOfMaterialCheckedBoxes.length > 0)
        newFilters.push({
          type: "Origin of Material",
          value: originOfMaterialCheckedBoxes,
        });
      if (historicalAccessionsCheckedBoxes.length === 1) {
        newFilters.push({
          type: "Historical Accessions",
          value:
            historicalAccessionsCheckedBoxes[0] === "true" ? "Yes" : "No",
        });
      }
      if (donorCodeCheckedBoxes.length > 0)
        newFilters.push({
          type: "Donor Code",
          value: donorCodeCheckedBoxes,
        });
      if (sampStatCheckedBoxes.length > 0)
        newFilters.push({
          type: "Biological Status",
          value: sampStatCheckedBoxes,
        });
      if (germplasmStorageCheckedBoxes.length > 0)
        newFilters.push({
          type: "Germplasm Storage",
          value: germplasmStorageCheckedBoxes,
        });
      if (availibilityCheckedBoxes.length > 0)
        newFilters.push({
          type: "Availibility",
          value: availibilityCheckedBoxes,
        });
      if (curationTypeCheckedBoxes.length > 0)
        newFilters.push({
          type: "Curation Type",
          value: curationTypeCheckedBoxes,
        });
      if (selectedUUIDs.length > 0) {
        newFilters.push({
          type: "Subsets",
          value: selectedSubsets.map((item) => item.title),
        });
      }

      dispatch(setActiveFilters(newFilters));

      setFilterBody(body);
    } catch (error) {
      console.error("Error applying filter:", error);
      setIsLoading(false);
      // setIsFilterApplied(false);
    }
  };
  useEffect(() => {
    if (resetTrigger) {
      dispatch(
        setInstituteCheckedBoxes(
          filterMode === "Passport Filter" ? [...defaultInstituteCodes] : [],
        ),
      );
      dispatch(setAccessionNumbers([]));
      dispatch(setGenotypeIds([]));
      dispatch(setPreferredAliases([]));
      dispatch(setCreationStartDate(null));
      dispatch(setCreationEndDate(null));
      dispatch(setAcquisitionStartDate(null));
      dispatch(setAcquisitionEndDate(null));
      dispatch(setCropCheckedBoxes([]));
      dispatch(setGenusCheckedBoxes([]));
      dispatch(setGenusSpeciesCheckedBoxes([]));
      dispatch(setSpeciesCheckedBoxes([]));
      dispatch(setOriginOfMaterialCheckedBoxes([]));
      dispatch(setHistoricalAccessionsCheckedBoxes(["false"]));
      dispatch(setDonorCodeCheckedBoxes([]));
      dispatch(setSampStatCheckedBoxes([]));
      dispatch(setGermplasmStorageCheckedBoxes([]));
      dispatch(setAvailibilityCheckedBoxes([]));
      dispatch(setCurationTypeCheckedBoxes([]));
      dispatch(setCheckedAccessions({}));
      // GenotypeExplorer also clears this, but it may not be loaded. A trigger
      // left on would stop the next reset from being noticed.
      dispatch(setResetTrigger(false));
    }
  }, [resetTrigger]);

  useEffect(() => {
    const convertDonorCodes = async () => {
      const donorCodes = donorCodeList.map((array) => array[0]);
      const donorInstituteFullNameObject =
        await genesysApi.getDonorInstituteFullName(donorCodes);

      const donorFullNameList = donorCodeList.map(([code, count]) => {
        const fullName = donorInstituteFullNameObject[code] ?? code;
        return [code, fullName, count];
      });
      setDonorNameList(donorFullNameList);
    };

    convertDonorCodes();
  }, [donorCodeList]);

  const resetFilters = async ({
    restoreDefaultInstitute = false,
    restoreDefaultGenotype = genotypeFilterDefault,
  } = {}) => {
    setIsResetLoading(true);

    try {
      const filterCode = await genesysApi.resetFilter(
        dispatch,
        restoreDefaultGenotype,
        restoreDefaultInstitute ? [...defaultInstituteCodes] : null,
      );
      setFilterCode(filterCode);
      const defaultFilters = [];
      if (restoreDefaultInstitute) {
        defaultFilters.push({
          type: "Institute Code",
          value: [...defaultInstituteCodes],
        });
        defaultFilters.push({
          type: "Historical Accessions",
          value: "No",
        });
      }
      if (restoreDefaultGenotype) {
        defaultFilters.push({ type: "Genotype Filter", value: "On" });
      }
      dispatch(setActiveFilters(defaultFilters));
      dispatch(
        setInstituteCheckedBoxes(
          restoreDefaultInstitute ? [...defaultInstituteCodes] : [],
        ),
      );
      dispatch(setHistoricalAccessionsCheckedBoxes(["false"]));
      dispatch(setResetTrigger(true));
      dispatch(setWildSearchValue(""));
      dispatch(setAccessionNameSearchValue(""));
      dispatch(setAliasSearchMode("sw"));
      setSelectedSubsets([]);
      setFilterBody({});
      setHasGenotype(restoreDefaultGenotype);
      instituteCheckedBoxesRef.current = restoreDefaultInstitute
        ? [...defaultInstituteCodes]
        : [];
      if (cropCheckedBoxesRef.current.length > 0)
        cropCheckedBoxesRef.current = [];
      setSubsetsTick((t) => t + 1);
    } catch (error) {
      console.error("Error handling reset filter:", error);
    } finally {
      setIsResetLoading(false);
    }
  };

  const handleResetFilter = () => {
    const restorePassportDefaults = filterMode === "Passport Filter";

    resetFilters({
      restoreDefaultInstitute: restorePassportDefaults,
      restoreDefaultGenotype: restorePassportDefaults
        ? genotypeFilterDefault
        : false,
    });
  };

  const handleFilterModeChange = (event) => {
    const nextFilterMode = event.target.value;

    if (nextFilterMode === filterMode) return;

    setFilterMode(nextFilterMode);
    resetFilters({
      restoreDefaultInstitute: nextFilterMode === "Passport Filter",
      restoreDefaultGenotype: false,
    });
  };

  return (
    <>
      <div className={styles.genolinkContainer}>
        <a
          href={appSourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.versionLink}
          title={`View Genolink ${appVersionLabel} source code on GitHub`}
        >
          {appVersionLabel}
        </a>
        <div className={styles.genolinkSubContainer}>
          <img
            src="Genolink.png"
            alt="Genolink-logo"
            className={styles.genolinkLogo}
          />
          <h2 className={styles.genolinkHeader}>Genolink</h2>
        </div>

        <div className={styles.poweredRow}>
          <MetadataFieldsSettings
            onSaveView={(finalSelectedColumns) =>
              handleSearch(wildSearchValue, finalSelectedColumns)
            }
          />
          <p className={styles.dataSourceNote}>
            Powered by{" "}
            <a
              href="https://www.genesys-pgr.org/"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.sourceLink}
              onMouseOver={(e) => (e.target.style.textDecoration = "underline")}
              onMouseOut={(e) => (e.target.style.textDecoration = "none")}
            >
              Genesys-PGR
            </a>
          </p>
          <a
            href="https://docs.plantinformatics.io/Genolink/user-guide/"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.helpButton}
          >
            <AiOutlineQuestionCircle size={30} /> Help
          </a>
        </div>
        <p className={styles.dataSourceNote}>
          Passport data sourced from Genesys-PGR. Use of this service means you
          agree to their{" "}
          <a
            href="https://www.genesys-pgr.org/content/legal/terms"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.sourceLink}
            onMouseOver={(e) => (e.target.style.textDecoration = "underline")}
            onMouseOut={(e) => (e.target.style.textDecoration = "none")}
          >
            Terms and Conditions{" "}
          </a>
          and acknowledge Genesys-PGR as the source when using Genolink data.
        </p>
      </div>
      <div>
        <Tabs
          defaultIndex={0}
          forceRenderTabPanel={true}
          onSelect={(index) => {
            if (index === GENOTYPE_TAB_INDEX) setGenotypeTabOpened(true);
          }}
        >
          <TabList>
            <Tab>Passport Data</Tab>
            <Tab>Genotype Data</Tab>
          </TabList>
          <TabPanel>
            <button
              type="button"
              className={styles.mobileFilterButton}
              onClick={() => setIsFilterPanelOpen(true)}
              aria-expanded={isFilterPanelOpen}
              aria-controls="passport-filter-panel"
            >
              Filters
              {activeFilters.length > 0 && (
                <span className={styles.filterCount}>{activeFilters.length}</span>
              )}
            </button>
            {isFilterPanelOpen && (
              <button
                type="button"
                className={styles.filterBackdrop}
                onClick={() => setIsFilterPanelOpen(false)}
                aria-label="Close filters"
              />
            )}
            <div className={styles.passportContentRow}>
              <div
                id="passport-filter-panel"
                className={`${styles.genesysFilterContainer} ${
                  isFilterPanelOpen ? styles.filterPanelOpen : ""
                }`}
              >
                {isResetLoading ? (
                  <div className={styles.filterPanelLoading}>
                    <LoadingComponent />
                  </div>
                ) : (
                  <>
                    <div className={styles.stickyTitles}>
                  <div className={styles.filterTitleRow}>
                    <h4>Filters</h4>
                    <button
                      type="button"
                      className={styles.closeFilterButton}
                      onClick={() => setIsFilterPanelOpen(false)}
                      aria-label="Close filters"
                    >
                      &times;
                    </button>
                  </div>
                  {initialRequestSent &&
                    (!isLoading ? (
                      <h5>Total Accessions: {totalAccessions}</h5>
                    ) : (
                      <LoadingComponent />
                    ))}
                  <div className={styles.filterActions}>
                    <button
                      type="button"
                      className={`${styles.buttonPrimary} ${styles.searchButton}`}
                      onClick={() => {
                        handleSearch(wildSearchValue);
                        setIsFilterPanelOpen(false);
                      }}
                      onMouseDown={() => document.activeElement?.blur()}
                    >
                      Apply Filter
                    </button>
                    <button
                      type="button"
                      className={styles.buttonSecondary}
                      onClick={handleResetFilter}
                    >
                      Reset Filter
                    </button>
                  </div>
                  <div className={styles.filterModeContainer}>
                    <h5>Filter Mode:</h5>
                    <select
                      value={filterMode}
                      onChange={handleFilterModeChange}
                      className={styles.filterModeSelect}
                    >
                      <option value="Passport Filter">Passport Filter</option>
                      <option value="Accession Filter">Accession Filter</option>
                      <option value="GenotypeId Filter">
                        GenotypeId Filter
                      </option>
                      <option value="PreferredAlias Filter">
                        PreferredAlias Filter
                      </option>
                    </select>
                  </div>
                </div>
                <div>
                  <h5
                    style={{
                      visibility:
                        activeFilters.length > 0 ? "visible" : "hidden",
                    }}
                  >
                    Active Filters
                  </h5>
                  {activeFilters.length > 0 ? (
                    <ul className={styles.activeFiltersList}>
                      {activeFilters.map((filter, index) => (
                        <li key={index} className={styles.activeFilterItem}>
                          <div className={styles.filterLabel}>
                            {filter.type}:
                          </div>
                          <div className={styles.filterValue}>
                            {Array.isArray(filter.value) &&
                            filter.type === "Accession Numbers" &&
                            filter.value.length > 2
                              ? `${filter.value[0]}, ..., ${
                                  filter.value[filter.value.length - 1]
                                }`
                              : Array.isArray(filter.value) &&
                                  filter.type === "Germplasm Storage"
                                ? filter.value
                                    .map((v) => germplasmStorageMapping[v])
                                    .filter(Boolean)
                                    .join(", ")
                                : Array.isArray(filter.value) &&
                                    filter.type === "Biological Status"
                                  ? filter.value
                                      .map((v) => sampStatMapping[v])
                                      .filter(Boolean)
                                      .join(", ")
                                  : filter.type === "Alias Search"
                                    ? `${
                                        filter.operator === "eq"
                                          ? "Exact"
                                          : filter.operator === "sw"
                                            ? "Starts with"
                                            : "Contains"
                                      }: ${filter.value}`
                                  : Array.isArray(filter.value)
                                    ? filter.value.join(", ")
                                    : filter.value}
                          </div>
                          <button
                            className={styles.removeFilterButton}
                            onClick={() => removeFilter(filter)}
                          >
                            <FaCircleXmark color="red" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                {filterMode === "Passport Filter" ? (
                  <>
                    <WildSearchFilter />
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Historical Accessions{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>
                      <div className={styles.drawerContent}>
                        <HistoricalAccessionsFilter
                          options={historicalAccessionsList}
                        />
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(event) => {
                          event.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Advanced Name/Alias search{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>
                      <div className={styles.drawerContent}>
                        <AliasSearchFilter />
                      </div>
                    </div>
                  </>
                ) : filterMode === "Accession Filter" ? (
                  <AccessionFilter />
                ) : filterMode === "PreferredAlias Filter" ? (
                  <PreferredAliasFilter />
                ) : (
                  <GenotypeIdFilter />
                )}
                {filterMode === "Passport Filter" && (
                  <>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          // toggle a CSS class on the parent
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Date <span className={styles.drawerArrow}></span>
                      </button>

                      <div className={styles.drawerContent}>
                        <DateRangeFilter type="Creation Start Date" />
                        <DateRangeFilter type="Creation End Date" />
                        <DateRangeFilter type="Acquisition Start Date" />
                        <DateRangeFilter type="Acquisition End Date" />
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Holding Institute{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>

                      <div className={styles.drawerContent}>
                        {instituteCode && instituteCode.length > 0 ? (
                          <MultiSelectFilter
                            options={instituteCode}
                            type="institueCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Crops <span className={styles.drawerArrow}></span>
                      </button>

                      <div className={styles.drawerContent}>
                        {cropList && cropList.length > 0 ? (
                          <MultiSelectFilter
                            options={cropList}
                            type="cropCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Taxonomy: Genus{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>
                      <div className={styles.drawerContent}>
                        {genusList && genusList.length > 0 ? (
                          <MultiSelectFilter
                            options={genusList}
                            type="genusCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Taxonomy: Genus Species{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>
                      <div className={styles.drawerContent}>
                        {genusSpeciesList && genusSpeciesList.length > 0 ? (
                          <MultiSelectFilter
                            options={genusSpeciesList}
                            type="genusSpeciesCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Taxonomy: Species{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>
                      <div className={styles.drawerContent}>
                        {speciesList && speciesList.length > 0 ? (
                          <>
                            <MultiSelectFilter
                              options={speciesList}
                              type="speciesCheckedBoxes"
                            />
                          </>
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Origin Of Material{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>

                      <div className={styles.drawerContent}>
                        {originOfMaterialList &&
                        originOfMaterialList.length > 0 ? (
                          <MultiSelectFilter
                            options={originOfMaterialList}
                            type="originOfMaterialCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Donor Institute{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>
                      <div className={styles.drawerContent}>
                        {donorNameList && donorNameList.length > 0 ? (
                          <MultiSelectFilter
                            options={donorNameList}
                            type="donorCodeCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Biological Status Of Accession{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>

                      <div className={styles.drawerContent}>
                        {sampStatList && sampStatList.length > 0 ? (
                          <MultiSelectFilter
                            options={sampStatList}
                            type="sampStatCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Type Of Germplasm Storage{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>

                      <div className={styles.drawerContent}>
                        {germplasmStorageList &&
                        germplasmStorageList.length > 0 ? (
                          <MultiSelectFilter
                            options={germplasmStorageList}
                            type="germplasmStorageCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Available for distribution{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>
                      <div className={styles.drawerContent}>
                        {availibilityList && availibilityList.length > 0 ? (
                          <MultiSelectFilter
                            options={availibilityList}
                            type="availibilityCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Curation type{" "}
                        <span className={styles.drawerArrow}></span>
                      </button>
                      <div className={styles.drawerContent}>
                        {curationTypeList && curationTypeList.length > 0 ? (
                          <MultiSelectFilter
                            options={curationTypeList}
                            type="curationTypeCheckedBoxes"
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={styles.drawer}>
                      <button
                        className={`${styles.btnInfo} ${styles.passportFilterDrawers}`}
                        onClick={(e) => {
                          e.currentTarget.parentElement.classList.toggle(
                            styles.open,
                          );
                        }}
                      >
                        Subsets <span className={styles.drawerArrow}></span>
                      </button>

                      <div className={styles.drawerContent}>
                        {subsets && subsets.length > 0 ? (
                          <Autocomplete
                            multiple
                            options={subsets}
                            getOptionLabel={(option) => option.title}
                            value={selectedSubsets}
                            onChange={(event, newValue) => {
                              // newValue is an array of the selected subset objects
                              setSelectedSubsets(newValue);
                            }}
                            renderValue={(selected) => (
                              <Box
                                sx={{
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: 0.5,
                                }}
                              >
                                {selected.map((option) => (
                                  <Chip
                                    key={option.uuid}
                                    label={option.title}
                                  />
                                ))}
                              </Box>
                            )}
                            renderInput={(params) => (
                              <TextField
                                {...params}
                                label="Select Subsets"
                                placeholder="Type to search..."
                                variant="outlined"
                              />
                            )}
                          />
                        ) : (
                          <p className={styles.unAwailableFilter}>
                            No available filters.
                          </p>
                        )}
                      </div>
                    </div>
                  </>
                )}
                    {filterMode === "Passport Filter" && (
                      <div>
                        <label
                          style={{
                            fontWeight: 500,
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={hasGenotype}
                            onChange={handleChange}
                            className={styles.mR8}
                          />
                          Check for genotype
                        </label>
                      </div>
                    )}
                  </>
                )}
              </div>
              <div
                className={styles.genesysResultContainer}
                style={{
                  backgroundImage: `url(${searchBackgroundImage})`,
                }}
              >
                {isLoading || isResetLoading ? (
                  <LoadingComponent />
                ) : (
                  <div className={styles.pageLayout}>
                    <div className={styles.searchResultsContainer}>
                      {initialRequestStatus === "pending" && (
                        <LoadingComponent />
                      )}

                      {initialRequestStatus === "error" && !mappingFailed && (
                        <div className={styles.alertBox}>
                          <div role="alert" className={styles.alertMessage}>
                            <strong>Error:</strong> Unable to load data from
                            Genesys.
                            <br />
                            Please check your connection or click the button
                            below.
                            <br />
                            <button
                              onClick={() => window.location.reload()}
                              className={styles.buttonDanger}
                            >
                              Refresh Page
                            </button>
                          </div>
                        </div>
                      )}

                      {(initialRequestStatus === "success" &&
                        searchResults?.length === 0) ||
                      (mappingFailed && searchResults?.length === 0) ? (
                        <div className={styles.noResultWrapper}>
                          <div className={styles.alertWarning} role="alert">
                            <strong>No data found.</strong> The selected filters
                            returned no results.
                            <br />
                            Please reset or try using different filters.
                          </div>
                        </div>
                      ) : null}

                      {initialRequestStatus === "success" &&
                        searchResults?.length > 0 && (
                          <MetadataSearchResultTable
                            filterCode={filterCode}
                            filterBody={filterBody}
                            hasGenotype={hasGenotype}
                          />
                        )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </TabPanel>
          <TabPanel>
            <div className={styles.genotypeResultContainer}>
              {genotypeTabOpened && (
                <Suspense fallback={<LoadingComponent />}>
                  <GenotypeExplorer />
                </Suspense>
              )}
            </div>
          </TabPanel>
        </Tabs>
      </div>

      <div className={styles.footerSection}>
        <p className={styles.footerDescription}>
          The Australian Grains Genebank (AGG) Strategic Partnership is a $30M
          joint investment between the Victorian State Government and the Grains
          Research and Development Corporation (GRDC) that aims to unlock the
          genetic potential of plant genetic resources for the benefit of
          Australian grain growers.{" "}
          <a
            href="https://agriculture.vic.gov.au/crops-and-horticulture/the-australian-grains-genebank"
            className={styles.footerLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            Learn More
          </a>
        </p>
        <div className={styles.logoContainer}>
          <img
            src="agriculture-victoria-logo.png"
            alt="Agriculture-Victoria-logo"
            className={styles.partnerLogo}
          />
          <img
            src="Australian-Grains-Genebank-logo.jpg"
            alt="Australian-Grains-Genebank-logo"
            className={styles.partnerLogo}
          />
          <a
            href="https://grdc.com.au"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              src="GRDC-logo.jpg"
              alt="GRDC-logo"
              className={styles.partnerLogo}
            />
          </a>
        </div>
      </div>
    </>
  );
};

export default SearchFilters;
