import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  useSyncExternalStore,
} from "react";
import { useSelector, useDispatch } from "react-redux";
import axios from "axios";
import {
  setPlatform,
  setResetTrigger,
  setWildSearchValue,
} from "../../redux/passport/passportActions";
import * as genotypeActions from "../../redux/genotype/genotypeActions";
import GenotypeSearchResultsTable from "./GenotypeSearchResultsTable";
import LoadingComponent from "../LoadingComponent";
import { linkageGroupFilter } from "./filters/LinkageGroupFilter";
import PositionRangeFilter from "./filters/PositionRangeFilter";
import VariantListFilter from "./filters/VariantListFilter";

import {
  faUser,
  faLock,
  faCopy,
  faCircleInfo,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import GenolinkGigwaApi from "../../api/GenolinkGigwaApi";
import GenolinkGerminateApi from "../../api/GenolinkGerminateApi";
import { genesysApi } from "../../pages/Home";
import { platforms, REQUIRE_GIGWA_CREDENTIALS } from "../../config/apiConfig";
import styles from "./GenotypeExplorer.module.css";
import SampleSourceTable from "./SampleSourceTable";

const MAX_GIGWA_ACCESSIONS = 1000;
const MIN_FILTER_PANE_WIDTH = 260;
const MAX_FILTER_PANE_WIDTH = 700;
const FILTER_PANE_RESIZE_STEP = 20;

const getGenotypeIdFromCallset = (callset) =>
  callset?.germplasmDbId?.split("§")?.[1] ?? "";

const getApiErrorMessage = (error) => {
  const responseData = error?.response?.data;

  if (typeof responseData === "string" && responseData.trim()) {
    return responseData;
  }

  if (typeof responseData?.error === "string" && responseData.error.trim()) {
    return responseData.error;
  }

  if (
    typeof responseData?.message === "string" &&
    responseData.message.trim()
  ) {
    return responseData.message;
  }

  return error?.message || "Unknown error";
};

const getCompleteNameParts = (completeName) => {
  const [accessionName, accessionNumber, genotypeId] = String(
    completeName ?? "",
  ).split("§");

  return { accessionName, accessionNumber, genotypeId };
};

const resolveCompleteNameForCallset = ({
  callset,
  namesForServer,
  accessionNames,
}) => {
  const genotypeId = getGenotypeIdFromCallset(callset);
  const accessionNumber = callset?.accessionNumber ?? "";

  const exactMatch = namesForServer.find((completeName) => {
    const parts = getCompleteNameParts(completeName);

    return (
      parts.genotypeId === genotypeId &&
      (!accessionNumber || parts.accessionNumber === accessionNumber)
    );
  });

  if (exactMatch) return exactMatch;

  const genotypeMatch = namesForServer.find(
    (completeName) =>
      getCompleteNameParts(completeName).genotypeId === genotypeId,
  );

  if (genotypeMatch) return genotypeMatch;

  const accessionName = accessionNames?.[accessionNumber];
  if (accessionName && accessionNumber && genotypeId) {
    return `${accessionName}§${accessionNumber}§${genotypeId}`;
  }

  return genotypeId || callset?.callSetDbId || "";
};

const GenotypeExplorer = () => {
  const [genolinkGerminateApi, setGenolinkGerminateApi] = useState(
    new GenolinkGerminateApi(),
  );
  const [copied, setCopied] = useState(false);
  const [posStart, setPosStart] = useState("");
  const [posEnd, setPosEnd] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGenomDataLoading, setIsGenomDataLoading] = useState(false);
  const [isExportGenomDataLoading, setIsExportGenomDataLoading] =
    useState(false);
  const [usernames, setUsernames] = useState([]);
  const [passwords, setPasswords] = useState([]);
  const [accessMode, setAccessMode] = useState([]);
  const [showDatasetSelector, setShowDatasetSelector] = useState(false);
  const [searchType, setSearchType] = useState("");
  const [selectedGigwaServers, setSelectedGigwaServers] = useState([]);
  const [accessionPlusAccessionNames, setAccessionPlusAccessionNames] =
    useState([]);
  const [exportServer, setExportServer] = useState("");
  const [variantPageSize, setVariantPageSize] = useState(100);
  const [callsetPageSize, setCallsetPageSize] = useState(
    MAX_GIGWA_ACCESSIONS,
  );
  const [filterPaneWidth, setFilterPaneWidth] = useState(320);

  const selectedOption = useSelector((state) => state.genotype.selectedOption);
  const genomData = useSelector((state) => state.genotype.genomData);
  const alleleData = useSelector((state) => state.genotype.alleleData);
  const datasets = useSelector((state) => state.genotype.datasets);
  const selectedDataset = useSelector(
    (state) => state.genotype.selectedDataset,
  );
  const selectedStudyDbId = useSelector(
    (state) => state.genotype.selectedStudyDbId,
  );
  const selectedVariantSetDbId = useSelector(
    (state) => state.genotype.selectedVariantSetDbId,
  );
  const callSetDetails = useSelector((state) => state.genotype.callSetDetails);
  const callSetDbIds = useSelector((state) => state.genotype.callSetDbIds);
  const germplasms = useSelector((state) => state.genotype.germplasms);
  const selectedCallSetDetails = useSelector(
    (state) => state.genotype.selectedCallSetDetails,
  );
  const isGenomeSearchSubmit = useSelector(
    (state) => state.genotype.isGenomeSearchSubmit,
  );
  const pagesPerServer = useSelector((state) => state.genotype.pagesPerServer);
  const genotypeCurrentPage = useSelector(
    (state) => state.genotype.genotypeCurrentPage,
  );
  const selectedGroups = useSelector((state) => state.genotype.selectedGroups);
  const linkageGroups = useSelector((state) => state.genotype.linkageGroups);
  const variantList = useSelector((state) => state.genotype.variantList);
  const numberOfGenesysAccessions = useSelector(
    (state) => state.genotype.numberOfGenesysAccessions,
  );
  const numberOfPresentAccessions = useSelector(
    (state) => state.genotype.numberOfPresentAccessions,
  );
  const numberOfMappedAccessions = useSelector(
    (state) => state.genotype.numberOfMappedAccessions,
  );
  const resetTrigger = useSelector((state) => state.passport.resetTrigger);
  const searchResults = useSelector((state) => state.passport.searchResults);
  const checkedAccessionsObject = useSelector(
    (state) => state.passport.checkedAccessions,
  );
  const checkedAccessionNamesObject = useSelector(
    (state) => state.passport.checkedAccessionNames,
  );

  const sampleSourceData = useSelector(
    (state) => state.genotype.sampleSourceData,
  );

  const { genotypeRecords } = genesysApi;
  const genotypeRecordsVersion = useSyncExternalStore(
    genotypeRecords.subscribe,
    genotypeRecords.getVersion,
  );

  const genolinkGigwaApisRef = useRef({});
  const genoSplitRef = useRef(null);
  const resizePointerRef = useRef(null);
  const checkedAccessions = Object.keys(checkedAccessionsObject);
  const checkedResults = useMemo(() => {
    return Array.isArray(searchResults)
      ? searchResults.filter((item) =>
          checkedAccessions.includes(item.accessionNumber),
        )
      : [];
  }, [searchResults, checkedAccessions]);
  const hasEmptyAlleleMatrixResult = useMemo(() => {
    if (!Array.isArray(alleleData) || alleleData.length === 0) return false;

    return alleleData.every((response) => {
      const result = response?.result;
      const hasVariantIds =
        Array.isArray(result?.variantDbIds) && result.variantDbIds.length > 0;
      const hasMatrixData = result?.dataMatrices?.some(
        (matrix) =>
          Array.isArray(matrix?.dataMatrix) && matrix.dataMatrix.length > 0,
      );

      return !hasVariantIds && !hasMatrixData;
    });
  }, [alleleData]);
  const dispatch = useDispatch();

  const getFilterPaneWidthBounds = useCallback(() => {
    const containerWidth = genoSplitRef.current?.getBoundingClientRect().width;
    const maxRatio = window.innerWidth <= 1024 ? 0.45 : 0.55;

    return {
      min: MIN_FILTER_PANE_WIDTH,
      max: Math.max(
        MIN_FILTER_PANE_WIDTH,
        Math.min(MAX_FILTER_PANE_WIDTH, (containerWidth || 0) * maxRatio),
      ),
    };
  }, []);

  const resizeFilterPane = useCallback(
    (clientX) => {
      const containerLeft =
        genoSplitRef.current?.getBoundingClientRect().left || 0;
      const { min, max } = getFilterPaneWidthBounds();
      setFilterPaneWidth(Math.min(max, Math.max(min, clientX - containerLeft)));
    },
    [getFilterPaneWidthBounds],
  );

  const handleResizePointerDown = useCallback((event) => {
    resizePointerRef.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }, []);

  const handleResizePointerMove = useCallback(
    (event) => {
      if (resizePointerRef.current === event.pointerId) {
        resizeFilterPane(event.clientX);
      }
    },
    [resizeFilterPane],
  );

  const handleResizePointerUp = useCallback((event) => {
    if (resizePointerRef.current !== event.pointerId) return;

    resizePointerRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, []);

  const handleResizeKeyDown = useCallback(
    (event) => {
      const { min, max } = getFilterPaneWidthBounds();
      let nextWidth = filterPaneWidth;

      if (event.key === "ArrowLeft") {
        nextWidth -= FILTER_PANE_RESIZE_STEP;
      } else if (event.key === "ArrowRight") {
        nextWidth += FILTER_PANE_RESIZE_STEP;
      } else if (event.key === "Home") {
        nextWidth = min;
      } else if (event.key === "End") {
        nextWidth = max;
      } else {
        return;
      }

      event.preventDefault();
      setFilterPaneWidth(Math.min(max, Math.max(min, nextWidth)));
    },
    [filterPaneWidth, getFilterPaneWidthBounds],
  );

  useEffect(() => {
    if (selectedOption === "Gigwa" && isGenomeSearchSubmit) {
      fetchData(genotypeCurrentPage);
    }
  }, [genotypeCurrentPage]);

  useEffect(() => {
    dispatch(genotypeActions.setGenomData([]));
  }, [selectedOption]);

  useEffect(() => {
    if (selectedGigwaServers.length > 0) {
      const defaultAccessModes = selectedGigwaServers.map(() => "public");
      const defaultUsernames = selectedGigwaServers.map(() => "");
      const defaultPasswords = selectedGigwaServers.map(() => "");

      setAccessMode(defaultAccessModes);
      setUsernames(defaultUsernames);
      setPasswords(defaultPasswords);
    }
  }, [selectedGigwaServers]);

  useEffect(() => {
    setExportServer((currentServer) =>
      selectedGigwaServers.includes(currentServer) ? currentServer : "",
    );
  }, [selectedGigwaServers]);

  useEffect(() => {
    if (resetTrigger) {
      handleReset();
      dispatch(setResetTrigger(false));
    }
  }, [resetTrigger]);

  useEffect(() => {
    if (selectedStudyDbId.length === 0 || resetTrigger) return;

    const fetchAllLinkageGroups = async () => {
      const allGroups = [];

      for (let i = 0; i < selectedGigwaServers.length; i++) {
        const studyDbId = selectedStudyDbId[i];
        const groups = await linkageGroupFilter({
          selectedStudyDbId: studyDbId,
          genolinkGigwaApi:
            genolinkGigwaApisRef.current[selectedGigwaServers[i]],
          genolinkGerminateApi: genolinkGerminateApi,
          platform: selectedOption,
          checkedAccessionsObject,
        });

        allGroups.push(...groups);
      }

      const uniqueGroups = Array.from(new Set(allGroups));
      dispatch(genotypeActions.setLinkageGroups(uniqueGroups));
    };

    fetchAllLinkageGroups();
  }, [
    selectedOption,
    selectedGigwaServers,
    selectedStudyDbId,
    checkedAccessionsObject,
  ]);
  const handleInputChange = (groupName) => {
    dispatch(genotypeActions.setSelectedGroups(groupName));
  };

  const handleUsernameChange = (index, value) => {
    const updatedUsernames = [...usernames];
    updatedUsernames[index] = value;
    setUsernames(updatedUsernames);
  };

  const handlePasswordChange = (index, value) => {
    const updatedPasswords = [...passwords];
    updatedPasswords[index] = value;
    setPasswords(updatedPasswords);
  };

  const handleAccessModeChange = (index, event) => {
    const updatedAccessMode = [...accessMode];
    updatedAccessMode[index] = event.target.value;
    setAccessMode(updatedAccessMode);
  };

  // Matches Gigwa servers to the ticked accessions. Existing API instances are
  // kept because a lookup in progress may be signing in with them.
  const syncGigwaServers = () => {
    const matchedServers = genesysApi.getServerUrlsForAccessions(
      checkedResults.map((item) => item.accessionNumber).filter(Boolean),
    );

    if (
      JSON.stringify(selectedGigwaServers) !== JSON.stringify(matchedServers)
    ) {
      setSelectedGigwaServers(matchedServers);
    }

    const current = genolinkGigwaApisRef.current;
    genolinkGigwaApisRef.current = Object.fromEntries(
      matchedServers.map((server) => [
        server,
        current[server] ?? new GenolinkGigwaApi(server),
      ]),
    );

    return matchedServers;
  };

  useEffect(() => {
    syncGigwaServers();
  }, [checkedResults, selectedGigwaServers, genotypeRecordsVersion]);

  const handleDatasetDetails = useCallback(
    (groupIndex, selectedValue) => {
      let updatedSelection = Array.isArray(selectedDataset)
        ? [...selectedDataset]
        : [];
      updatedSelection[groupIndex] = [selectedValue];
      dispatch(genotypeActions.setSelectedDataset(updatedSelection));

      const selectedVariantSetDbIdLocal = datasets.map((innerArray, index) =>
        innerArray.filter(
          (variantSetDbId) => variantSetDbId === updatedSelection[index]?.[0],
        ),
      );

      const selectedCallSets = callSetDetails.map((server, gIdx) =>
        server.filter((callset) => {
          const sel = updatedSelection[gIdx]?.[0];
          if (!sel) return false;
          return sel === callset.variantSetDbIds[0];
        }),
      );

      const selectedCallSetDbIdsLocal = selectedCallSets.map((server) =>
        server.map((callset) => callset.callSetDbId),
      );

      const selectedAccessionPlusAccessionName = selectedCallSets.map(
        (matchedCallsets, gIdx) => {
          if (!matchedCallsets?.length) return [];

          const namesForServer = accessionPlusAccessionNames[gIdx] ?? [];
          return matchedCallsets.map((callset) =>
            resolveCompleteNameForCallset({
              callset,
              namesForServer,
              accessionNames: checkedAccessionNamesObject,
            }),
          );
        },
      );

      dispatch(genotypeActions.setSelectedCallSetDetails(selectedCallSets));

      const selectedStudyDbIdLocal = datasets.map((innerArray, index) =>
        innerArray
          .filter(
            (variantSetDbId) => variantSetDbId === updatedSelection[index]?.[0],
          )
          .map((variantSetDbId) =>
            variantSetDbId.split("§").slice(0, 2).join("§"),
          ),
      );

      dispatch(
        genotypeActions.setSelectedVariantSetDbId(selectedVariantSetDbIdLocal),
      );
      dispatch(genotypeActions.setSelectedCallSetDetails(selectedCallSets));
      dispatch(genotypeActions.setSelectedStudyDbId(selectedStudyDbIdLocal));
      dispatch(genotypeActions.setCallSetDbIds(selectedCallSetDbIdsLocal));
      dispatch(
        genotypeActions.setCompleteNames(selectedAccessionPlusAccessionName),
      );
    },
    [
      dispatch,
      datasets,
      callSetDetails,
      selectedDataset,
      accessionPlusAccessionNames,
      checkedAccessionNamesObject,
    ],
  );
  const handleExportVCF = async () => {
    setIsExportGenomDataLoading(true);
    if (!exportServer) {
      alert("Please select a server for export.");
      setIsExportGenomDataLoading(false);
      return;
    }
    const apiInstance = genolinkGigwaApisRef.current[exportServer];
    if (!apiInstance) {
      alert("API instance for the selected server was not found.");
      setIsExportGenomDataLoading(false);
      return;
    }

    const exportIndex = selectedGigwaServers.findIndex(
      (srv) => srv === exportServer,
    );
    const exportSamples =
      exportIndex !== -1 && selectedCallSetDetails[exportIndex]
        ? selectedCallSetDetails[exportIndex]
        : [];
    const body = {
      variantList: variantList,
      selectedCallSetDetails: exportSamples,
      variantPage: genotypeCurrentPage,
      linkagegroups: selectedGroups ? selectedGroups : "",
      start: posStart || -1,
      end: posEnd || -1,
    };

    try {
      await apiInstance.exportGigwaVCF(body);
      setIsExportGenomDataLoading(false);
    } catch (error) {
      setIsExportGenomDataLoading(false);
      console.error("Export failed:", error);
    }
  };

  const handleSearch = async () => {
    try {
      if (checkedAccessions.length === 0) {
        alert("Please select accessions from the passport table.");
        return;
      }

      // The records name each accession's server, so a missing server only
      // means something once they are loaded.
      let gigwaServers = selectedGigwaServers;
      const tickedAccessions = checkedResults
        .map((item) => item.accessionNumber)
        .filter(Boolean);
      if (!tickedAccessions.every((acc) => genotypeRecords.isLoaded(acc))) {
        setIsLoading(true);
        try {
          await genotypeRecords.ensure(tickedAccessions);
        } catch (error) {
          console.error("Failed to fetch genotype records:", error);
          alert("Unable to load genotype records. Please try again.");
          return;
        }

        gigwaServers = syncGigwaServers();
        // Newly found servers may need credentials: show them first.
        if (
          REQUIRE_GIGWA_CREDENTIALS &&
          JSON.stringify(gigwaServers) !== JSON.stringify(selectedGigwaServers)
        ) {
          return;
        }
      }

      if (Object.keys(genolinkGigwaApisRef.current).length === 0) {
        alert("No valid Gigwa servers available.");
        return;
      }

      if (selectedOption === "Gigwa") {
        if (checkedAccessions.length > MAX_GIGWA_ACCESSIONS) {
          alert(
            `A maximum of ${MAX_GIGWA_ACCESSIONS} accessions can be searched for genotype data at one time. You currently have ${checkedAccessions.length} accessions selected. Please reduce your selection and try again.`,
          );
          return;
        }

        const hasMissingCredentials = gigwaServers.some(
          (server, index) => {
            return (
              accessMode[index] === "private" &&
              (!usernames[index]?.trim() || !passwords[index]?.trim())
            );
          },
        );

        if (hasMissingCredentials) {
          alert(
            "Please enter both username and password for all private servers.",
          );
          return;
        }

        if (isGenomeSearchSubmit) {
          const missingDatasetSelection = gigwaServers.some(
            (_, index) => {
              return (
                !datasets[index] ||
                datasets[index].length === 0 ||
                !selectedDataset[index] ||
                selectedDataset[index].length === 0
              );
            },
          );
          if (missingDatasetSelection) {
            alert("Please select a dataset for each server before continuing.");
            return;
          }
        }

        if (!isGenomeSearchSubmit) {
          setIsLoading(true);
          const authResults = await Promise.all(
            gigwaServers.map(async (server, index) => {
              const username =
                accessMode[index] === "private" ? usernames[index] : "";
              const password =
                accessMode[index] === "private" ? passwords[index] : "";

              try {
                await genolinkGigwaApisRef.current[server].getGigwaToken(
                  username,
                  password,
                );
                return { server, success: true };
              } catch (error) {
                const status = error.response?.status;
                const message = getApiErrorMessage(error);
                const isAuthenticationError =
                  status === 401 || /invalid username or password/i.test(message);

                return {
                  server,
                  success: false,
                  message,
                  isAuthenticationError,
                };
              }
            }),
          );

          const failed = authResults.filter((res) => !res.success);
          if (failed.length > 0) {
            const messages = failed
              .map((failure) => {
                if (!failure.isAuthenticationError) return failure.message;

                return `Authentication failed for ${failure.server?.replace(
                  /^https?:\/\//,
                  "",
                )}: ${failure.message}`;
              })
              .join("\n");

            alert(messages);
            setIsLoading(false);
            return;
          }

          const accessions = checkedResults?.map(
            (item) => item.accessionNumber,
          );

          const accessionDoiPairs =
            checkedResults?.map((item) => ({
              accessionNumber: item.accessionNumber,
              doi: item.doi,
            })) || [];

          const fetchRequests = Object.values(genolinkGigwaApisRef.current).map(
            (api) =>
              api.searchSamplesInDatasets({
                accessions,
                accessionNames: checkedAccessionNamesObject,
                accessionDoiPairs,
              }),
          );

          const responses = await Promise.all(fetchRequests);

          let combinedResults = {
            combinedResult: [],
            uniqueGermplasmPresence: [],
            datasetNames: [],
            numberOfGenesysAccessions: [],
            numberOfPresentAccessions: [],
            numberOfMappedAccessions: [],
            accessionPlusAccessionName: [],
          };

          responses.forEach(
            ({
              combinedResult,
              uniqueGermplasmPresence,
              datasetNames,
              numberOfGenesysAccessions,
              numberOfPresentAccessions,
              numberOfMappedAccessions,
              accessionPlusAccessionName,
            }) => {
              combinedResults.combinedResult.push(combinedResult);
              combinedResults.uniqueGermplasmPresence.push(
                uniqueGermplasmPresence,
              );
              combinedResults.datasetNames.push(datasetNames);
              combinedResults.numberOfGenesysAccessions.push(
                numberOfGenesysAccessions,
              );
              combinedResults.numberOfPresentAccessions.push(
                numberOfPresentAccessions,
              );
              combinedResults.numberOfMappedAccessions.push(
                numberOfMappedAccessions,
              );
              combinedResults.accessionPlusAccessionName.push(
                accessionPlusAccessionName,
              );
            },
          );

          const totalNumberOfGenesysAccessions =
            combinedResults.numberOfGenesysAccessions[0];
          dispatch(
            genotypeActions.setNumberOfGenesysAccessions(
              totalNumberOfGenesysAccessions,
            ),
          );
          dispatch(
            genotypeActions.setNumberOfPresentAccessions(
              combinedResults.numberOfPresentAccessions,
            ),
          );
          dispatch(
            genotypeActions.setNumberOfMappedAccessions(
              combinedResults.numberOfMappedAccessions,
            ),
          );

          setAccessionPlusAccessionNames(
            combinedResults.accessionPlusAccessionName,
          );

          if (combinedResults.combinedResult.length === 0) {
            alert("No genotype data found across all Gigwa servers.");
            return;
          }

          dispatch(genotypeActions.setDatasets(combinedResults.datasetNames));

          dispatch(
            genotypeActions.setCallSetDetails(combinedResults.combinedResult),
          );
          dispatch(
            genotypeActions.setGermplasms(
              combinedResults.uniqueGermplasmPresence,
            ),
          );

          const flattenedSampleSourceData =
            combinedResults.combinedResult.flat();
          dispatch(
            genotypeActions.setSampleSourceData(flattenedSampleSourceData),
          );
          dispatch(genotypeActions.setIsGenomeSearchSubmit(true));
          setIsLoading(false);
          setShowDatasetSelector(true);
        }

        if (selectedCallSetDetails.length > 0) {
          await fetchData(1);
          dispatch(genotypeActions.setGenotypeCurrentPage(1));
        }
      } else if (selectedOption === "Germinate") {
        if (isGenomeSearchSubmit) {
          await fetchData(1);
        } else {
          dispatch(genotypeActions.setIsGenomeSearchSubmit(true));
        }
        setShowPrivacyRadio(false);
      }
    } catch (error) {
      console.error(error);
      let message = "An unexpected error occurred.";
      if (axios.isAxiosError(error)) {
        const status = error.response ? error.response.status : null;
        const backendMessage = getApiErrorMessage(error);
        switch (status) {
          case 401:
            message = `Authentication failed: ${backendMessage}`;
            break;
          case 403:
            message = backendMessage;
            break;
          case 404:
            message = "No genotype data found in the Database!";
            break;
          default:
            message = "An error occurred: " + backendMessage;
            break;
        }
      }
      alert(message);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchData = async (page) => {
    try {
      if (checkedAccessions.length === 0) {
        alert("Please select accessions from the passport table.");
        return;
      }
      if (Object.keys(genolinkGigwaApisRef.current).length === 0) {
        alert("No valid Gigwa servers available.");
        return;
      }

      setIsGenomDataLoading(true);

      if (selectedOption === "Gigwa") {
        // Helper: filter out servers that don’t have this page, then build paired requests
        const buildAlleleReqs = (buildBody) => {
          return Object.entries(genolinkGigwaApisRef.current)
            .map(([server, api], originalIndex) => ({
              server,
              api,
              idx: originalIndex,
            }))
            .filter(({ idx }) => {
              // A first-page request represents a new search and must not be
              // blocked by page counts from the previous filter criteria.
              if (page === 1) return true;

              const pages = pagesPerServer?.[idx];
              return !(Array.isArray(pages) && page > pages.length);
            })
            .map(({ api, idx }) => ({
              api,
              idx,
              promise: api.fetchAlleles(buildBody(idx)),
            }));
        };

        let alleleReqs = [];
        if (posStart && posEnd && selectedGroups) {
          alleleReqs = buildAlleleReqs((index) => ({
            callSetDbIds: callSetDbIds[index],
            variantSetDbIds: selectedVariantSetDbId[index],
            positionRanges: selectedGroups
              ? [`${selectedGroups}:${posStart}-${posEnd}`]
              : [],
            dataMatrixAbbreviations: ["GT"],
            pagination: [
              {
                dimension: "variants",
                page: page - 1,
                pageSize: variantPageSize,
              },
              { dimension: "callsets", page: 0, pageSize: callsetPageSize },
            ],
          }));
        } else if (posStart && !posEnd && selectedGroups) {
          alleleReqs = buildAlleleReqs((index) => ({
            callSetDbIds: callSetDbIds[index],
            variantSetDbIds: selectedVariantSetDbId[index],
            positionRanges: selectedGroups
              ? [`${selectedGroups}:${posStart}-`]
              : [],
            dataMatrixAbbreviations: ["GT"],
            pagination: [
              {
                dimension: "variants",
                page: page - 1,
                pageSize: variantPageSize,
              },
              { dimension: "callsets", page: 0, pageSize: callsetPageSize },
            ],
          }));
        } else if (!posStart && posEnd && selectedGroups) {
          alleleReqs = buildAlleleReqs((index) => ({
            callSetDbIds: callSetDbIds[index],
            variantSetDbIds: selectedVariantSetDbId[index],
            positionRanges: selectedGroups
              ? [`${selectedGroups}:-${posEnd}`]
              : [],
            dataMatrixAbbreviations: ["GT"],
            pagination: [
              {
                dimension: "variants",
                page: page - 1,
                pageSize: variantPageSize,
              },
              { dimension: "callsets", page: 0, pageSize: callsetPageSize },
            ],
          }));
        } else if (!posStart && !posEnd && selectedGroups) {
          alleleReqs = buildAlleleReqs((index) => ({
            callSetDbIds: callSetDbIds[index],
            variantSetDbIds: selectedVariantSetDbId[index],
            positionRanges: [selectedGroups],
            dataMatrixAbbreviations: ["GT"],
            pagination: [
              {
                dimension: "variants",
                page: page - 1,
                pageSize: variantPageSize,
              },
              { dimension: "callsets", page: 0, pageSize: callsetPageSize },
            ],
          }));
        } else if ((posStart || posEnd) && !selectedGroups) {
          alert("Please select the Chromosome");
          return;
        } else if (variantList.length > 0) {
          alleleReqs = buildAlleleReqs((index) => ({
            callSetDbIds: callSetDbIds[index],
            variantSetDbIds: selectedVariantSetDbId[index],
            variantDbIds: variantList.map(
              (variant) =>
                `${selectedVariantSetDbId[index][0].split("§")[0]}§${variant}`,
            ),
            dataMatrixAbbreviations: ["GT"],
            pagination: [
              {
                dimension: "variants",
                page: page - 1,
                pageSize: variantPageSize,
              },
              { dimension: "callsets", page: 0, pageSize: callsetPageSize },
            ],
          }));
        } else {
          alleleReqs = buildAlleleReqs((index) => ({
            callSetDbIds: callSetDbIds[index],
            variantSetDbIds: selectedVariantSetDbId[index],
            dataMatrixAbbreviations: ["GT"],
            pagination: [
              {
                dimension: "variants",
                page: page - 1,
                pageSize: variantPageSize,
              },
              { dimension: "callsets", page: 0, pageSize: callsetPageSize },
            ],
          }));
        }

        // Run allele requests
        const alleleResponses = await Promise.all(
          alleleReqs.map((r) => r.promise),
        );

        // Build fetchVariants from the paired (api, idx) metadata; skip empties
        const fetchVariantRequests = alleleResponses.flatMap((resp, i) => {
          const variantDbIds = resp?.result?.variantDbIds;
          if (!Array.isArray(variantDbIds) || variantDbIds.length === 0)
            return [];
          const { api, idx } = alleleReqs[i];
          return [
            api.fetchVariants({
              variantDbIds,
            }),
          ];
        });

        const variantResponses = await Promise.all(fetchVariantRequests);

        // Refresh pagination for every new search because different filters
        // can produce a different number of variants, including zero.
        if (page === 1 || pagesPerServer.length === 0) {
          const newPagesPerServer = alleleResponses.map((server) => {
            const varPag = server?.result?.pagination?.find(
              (p) => (p.dimension || "").toUpperCase() === "VARIANTS",
            );
            const count = varPag?.totalCount ?? 0;
            const fullPages = Math.floor(count / variantPageSize);
            const remainder = count % variantPageSize;
            const pagesArr = Array(fullPages).fill(variantPageSize);
            if (remainder > 0) pagesArr.push(remainder);
            return pagesArr;
          });
          dispatch(genotypeActions.setPagesPerServer(newPagesPerServer));

          const globalPageCount = Math.max(
            ...newPagesPerServer.map((arr) => arr.length),
            0,
          );
          const newGlobalPageLengths = Array.from(
            { length: globalPageCount },
            (_, i) =>
              newPagesPerServer.reduce((sum, pagesArr) => {
                if (pagesArr[i] !== undefined) {
                  return (
                    sum +
                    (i < pagesArr.length - 1 ? variantPageSize : pagesArr[i])
                  );
                }
                return sum;
              }, 0),
          );
          dispatch(genotypeActions.setPageLengths(newGlobalPageLengths));
        }

        // Update pageLengths for this page from real variant responses
        dispatch((dispatch, getState) => {
          const state = getState();
          const prevPageLengths = state.genotype.pageLengths || [];
          const totalVariantsOnThisPage = variantResponses.reduce(
            (sum, r) => sum + (r?.result?.data?.length ?? 0),
            0,
          );
          const updated = [...prevPageLengths];
          updated[page - 1] = totalVariantsOnThisPage;
          dispatch(genotypeActions.setPageLengths(updated));
        });

        dispatch(genotypeActions.setGenomData(variantResponses));
        dispatch(genotypeActions.setAlleleData(alleleResponses));
      } else if (selectedOption === "Germinate") {
        const Accessions = checkedResults?.map((item) => item.accessionNumber);
        const responses = await Promise.all(
          Accessions.map((accession) =>
            genolinkGerminateApi.fetchCallsetDataForAccession(
              username,
              password,
              accession,
              selectedGroups,
              posStart,
              posEnd,
            ),
          ),
        );
        const allGenomicData = responses.map((response) => response.data);
        dispatch(genotypeActions.setGenomData(allGenomicData));
      }
    } catch (error) {
      console.error(error);
      alert("An error occurred: " + error.message);
    } finally {
      setIsGenomDataLoading(false);
    }
  };

  const handleReset = () => {
    setShowDatasetSelector(false);
    setPosStart("");
    setPosEnd("");
    setExportServer("");
    dispatch(genotypeActions.resetGenotype());
    dispatch(setWildSearchValue(""));
    setSearchType("");
    setSelectedGigwaServers([]);
    genolinkGigwaApisRef.current = {};
    dispatch(genotypeActions.resetGenotype());
    dispatch(genotypeActions.setSampleSourceData([]));
  };

  const handleOptionChange = (event) => {
    dispatch(genotypeActions.setIsGenomeSearchSubmit(false));
    const newSelectedOption = event.target.value;
    dispatch(genotypeActions.setSelectedOption(newSelectedOption));
    dispatch(setPlatform(newSelectedOption));
    setShowPrivacyRadio(true);
  };

  const handleSearchTypeChange = (newType) => {
    if (newType !== searchType) {
      if (newType === "PositionRange") {
        dispatch(genotypeActions.setVariantList([]));
      } else if (newType === "VariantIDs") {
        setPosStart("");
        setPosEnd("");
        dispatch(genotypeActions.setSelectedGroups(""));
      }
    }
    setSearchType(newType);
  };

  const handleCopyGermplasms = () => {
    const flatSamples = germplasms.flat();
    navigator.clipboard
      .writeText(flatSamples.join("\n"))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch((err) => console.error("Failed to copy germplasms: ", err));
  };

  const CHROMConverter = (CHROM) => {
    const mapping = {
      1: "chr1A",
      2: "chr1B",
      3: "chr1D",
      4: "chr2A",
      5: "chr2B",
      6: "chr2D",
      7: "chr3A",
      8: "chr3B",
      9: "chr3D",
      10: "chr4A",
      11: "chr4B",
      12: "chr4D",
      13: "chr5A",
      14: "chr5B",
      15: "chr5D",
      16: "chr6A",
      17: "chr6B",
      18: "chr6D",
      19: "chr7A",
      20: "chr7B",
      21: "chr7D",
    };
    return mapping[CHROM] || null;
  };

  return (
    Array.isArray(searchResults) && (
      <div className={styles.genotypeWorkspace}>
        <header className={styles.workspaceHeader}>
          <div className={styles.titleRow}>
            <h3>Genotype Data</h3>
            <span className={styles.genotypeInfo}>
              <button
                type="button"
                className={styles.infoButton}
                aria-label="How to use Genotype Data"
                aria-describedby="genotype-data-tip"
              >
                <FontAwesomeIcon icon={faCircleInfo} />
              </button>
              <span
                id="genotype-data-tip"
                className={styles.infoTooltip}
                role="tooltip"
              >
                <strong>How it works</strong>
                <span>
                  Selected accessions with genotype IDs reveal matching
                  servers.
                </span>
                <span>
                  Select Lookup Data to find available Gigwa projects and
                  datasets.
                </span>
                <span>
                  Apply genotype filters, then select Search Genotype to view
                  results.
                </span>
              </span>
            </span>
          </div>
          {checkedAccessions.length === 0 && (
            <p className={styles.selectionHint} role="alert">
              Select accessions in Passport Data to begin.
            </p>
          )}
        </header>
        {isLoading && <LoadingComponent />}
        <div
          ref={genoSplitRef}
          className={styles.genoSplit}
          style={{ "--filter-pane-width": `${filterPaneWidth}px` }}
        >
          {/* LEFT: FILTERS */}
          <aside className={styles.filtersPane}>
            <div className={styles.paneHeader}>
              <h4>Filters</h4>
            </div>
            <div className={styles.searchContainer}>
              {platforms.length > 1 && (
                <select
                  className={styles.platformSelector}
                  onChange={handleOptionChange}
                  value={selectedOption}
                >
                  {platforms.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              )}

              {!isGenomeSearchSubmit ? (
                <button
                  type="button"
                  className={styles.buttonPrimary}
                  onClick={handleSearch}
                >
                  Lookup Data
                </button>
              ) : (
                //  {isGenomeSearchSubmit ? "Search Genotype" :
                <div className={styles.searchActions}>
                  <button
                    type="button"
                    className={styles.buttonPrimary}
                    onClick={handleSearch}
                  >
                    Search Genotype
                  </button>
                  <button
                    type="button"
                    className={styles.buttonSecondary}
                    onClick={handleReset}
                  >
                    Reset
                  </button>
                </div>
              )}
            </div>

            {!isGenomeSearchSubmit && (
              <div>
                {selectedGigwaServers.length > 0 && <h4>Server found:</h4>}
                {selectedGigwaServers.map((server, index) => (
                  <div key={server} style={{ marginBottom: "15px" }}>
                    <h5 className={styles.serverFoundName}>
                      {server?.replace(/^https?:\/\//, "")}
                    </h5>
                    {REQUIRE_GIGWA_CREDENTIALS && (
                      <>
                        <div className={styles.accessModeToggle}>
                          <label>
                            <input
                              type="radio"
                              value="private"
                              checked={accessMode[index] === "private"}
                              onChange={(e) => handleAccessModeChange(index, e)}
                            />
                            Private
                          </label>
                          <label>
                            <input
                              type="radio"
                              value="public"
                              checked={accessMode[index] === "public"}
                              onChange={(e) => handleAccessModeChange(index, e)}
                            />
                            Public
                          </label>
                        </div>

                        {accessMode[index] === "private" && (
                          <>
                            <div className={styles.inputGroup}>
                              <span className={styles.inputGroupAddon}>
                                <FontAwesomeIcon icon={faUser} />
                              </span>
                              <input
                                type="text"
                                className={styles.formControl}
                                placeholder="Username"
                                value={usernames[index] || ""}
                                onChange={(e) =>
                                  handleUsernameChange(index, e.target.value)
                                }
                              />
                            </div>
                            <div className={styles.inputGroup}>
                              <span className={styles.inputGroupAddon}>
                                <FontAwesomeIcon icon={faLock} />
                              </span>
                              <input
                                type="password"
                                className={styles.formControl}
                                placeholder="Password"
                                value={passwords[index] || ""}
                                onChange={(e) =>
                                  handlePasswordChange(index, e.target.value)
                                }
                              />
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}

            {selectedOption === "Gigwa" && showDatasetSelector && (
              <div>
                <h3>Search Summary</h3>
                {selectedGigwaServers.map((server, index) => (
                  <div key={server} className={styles.serverSummaryBox}>
                    <h4>Server: {server?.replace(/^https?:\/\//, "")}</h4>
                    <h5>
                      {numberOfMappedAccessions[index]} of{" "}
                      {numberOfGenesysAccessions} accessions have sample name
                      mappings.
                    </h5>
                    <h5>
                      {numberOfPresentAccessions[index]} of{" "}
                      {numberOfGenesysAccessions} accessions have genotypes in
                      Gigwa.
                    </h5>
                  </div>
                ))}
                {!copied ? (
                  <button
                    type="button"
                    className={styles.copySampleButton}
                    onClick={handleCopyGermplasms}
                  >
                    <FontAwesomeIcon
                      icon={faCopy}
                      className={styles.copyIcon}
                    />{" "}
                    Copy Sample-Names
                  </button>
                ) : (
                  <span className={styles.copySuccessText}>Copied!</span>
                )}

                <br />
                <div className={styles.datasetSelectorContainer}>
                  <h4>Select Dataset:</h4>
                  {datasets &&
                    datasets.map((datasetGroup, groupIndex) => (
                      <fieldset
                        key={groupIndex}
                        className={styles.datasetGroupFieldset}
                      >
                        <legend>
                          Server:{" "}
                          {selectedGigwaServers[groupIndex]?.replace(
                            /^https?:\/\//,
                            "",
                          )}
                        </legend>
                        {datasetGroup.map((dataset) => (
                          <label key={dataset} className={styles.radioLabel}>
                            <input
                              type="radio"
                              name={`dataset-group-${groupIndex}`}
                              value={dataset}
                              checked={
                                selectedDataset[groupIndex]?.[0] === dataset
                              }
                              onChange={() =>
                                handleDatasetDetails(groupIndex, dataset)
                              }
                            />
                            {dataset}
                          </label>
                        ))}
                      </fieldset>
                    ))}
                </div>
              </div>
            )}

            {/* Filters that depend on searchType */}
            {showDatasetSelector && (
              <select
                value={searchType || ""}
                onChange={(e) => handleSearchTypeChange(e.target.value)}
                className={styles.filterTypeSelect}
                disabled={selectedGigwaServers.some(
                  (_, index) =>
                    !datasets?.[index] ||
                    datasets[index].length === 0 ||
                    !selectedDataset?.[index] ||
                    selectedDataset[index].length === 0,
                )}
              >
                <option value="" disabled>
                  Filter Type
                </option>
                <option value="PositionRange">PositionRange</option>
                <option value="VariantIDs">VariantIDs</option>
              </select>
            )}

            {showDatasetSelector &&
              (searchType === "PositionRange" ? (
                <>
                  <PositionRangeFilter
                    posStart={posStart}
                    setPosStart={setPosStart}
                    posEnd={posEnd}
                    setPosEnd={setPosEnd}
                  />
                  <div>
                    <select
                      value={selectedGroups || ""}
                      onChange={(e) => handleInputChange(e.target.value)}
                    >
                      <option value="" disabled>
                        Select a chromosome
                      </option>
                      {linkageGroups.map((group) => (
                        <option key={group} value={group}>
                          {selectedOption === "Germinate"
                            ? CHROMConverter(group)
                            : group}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : searchType === "VariantIDs" ? (
                <VariantListFilter />
              ) : null)}

            {selectedOption === "Germinate" && !showPrivacyRadio && (
              <>
                <PositionRangeFilter
                  posStart={posStart}
                  setPosStart={setPosStart}
                  posEnd={posEnd}
                  setPosEnd={setPosEnd}
                />
                <div>
                  <select
                    id="linkageGroupSelect"
                    className={styles.formControl}
                    value={selectedGroups || ""}
                    onChange={(e) => handleInputChange(e.target.value)}
                  >
                    <option value="" disabled>
                      Select a chromosome
                    </option>
                    {linkageGroups.map((group) => (
                      <option key={group} value={group}>
                        {selectedOption === "Germinate"
                          ? CHROMConverter(group)
                          : group}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </aside>

          <div
            className={styles.paneResizeHandle}
            role="separator"
            aria-label="Resize filters and results panes"
            aria-orientation="vertical"
            aria-valuemin={MIN_FILTER_PANE_WIDTH}
            aria-valuemax={MAX_FILTER_PANE_WIDTH}
            aria-valuenow={Math.round(filterPaneWidth)}
            tabIndex={0}
            onPointerDown={handleResizePointerDown}
            onPointerMove={handleResizePointerMove}
            onPointerUp={handleResizePointerUp}
            onPointerCancel={handleResizePointerUp}
            onKeyDown={handleResizeKeyDown}
          />

          {/* RIGHT: RESULTS */}
          <main className={styles.resultsPane}>
            <div className={styles.paneHeader}>
              <h4>Results</h4>
            </div>
            {isGenomDataLoading && <LoadingComponent />}

            {genomData.length > 0 &&
            alleleData &&
            !isGenomDataLoading &&
            selectedOption === "Gigwa" ? (
              <>
                <div className={styles.resultsArea}>
                  <div className={styles.tableScroll}>
                    <GenotypeSearchResultsTable
                      variantPageSize={variantPageSize}
                    />
                  </div>
                </div>

                {isExportGenomDataLoading && <LoadingComponent />}
                {!isExportGenomDataLoading && (
                  <div className={styles.exportBar}>
                    <select
                      id="exportServerSelect"
                      value={exportServer}
                      onChange={(e) => setExportServer(e.target.value)}
                    >
                      <option value="" disabled>
                        Select server
                      </option>
                      {selectedGigwaServers.map((server) => (
                        <option key={server} value={server}>
                          {server}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={handleExportVCF}
                      className={styles.buttonPrimary}
                    >
                      Export VCF
                    </button>
                  </div>
                )}
              </>
            ) : selectedOption === "Germinate" &&
              genomData &&
              !isGenomDataLoading ? (
              <GenotypeSearchResultsTable />
            ) : null}
            {selectedOption === "Gigwa" &&
              genomData.length == 0 &&
              alleleData.length == 0 &&
              Array.isArray(sampleSourceData) &&
              sampleSourceData.length > 0 && (
                <div className={styles.resultsArea}>
                  <div className={styles.tableScroll}>
                    <SampleSourceTable sampleSourceData={sampleSourceData} />
                  </div>
                </div>
              )}
            {selectedOption === "Gigwa" &&
              !isGenomDataLoading &&
              genomData.length === 0 &&
              hasEmptyAlleleMatrixResult && (
                <div className={styles.emptyResults} role="status">
                  <strong>No genotype data found.</strong>
                  <span>
                    No variants matched the selected filters or variant IDs.
                    Try adjusting your search.
                  </span>
                </div>
              )}
          </main>
        </div>
      </div>
    )
  );
};

export default GenotypeExplorer;
