// Server-side equivalent of buildGenotypedRequestBody() in
// front/src/api/GenesysApi.js. The two must select the same accessions for
// every GENOTYPE_MAPPING_SOURCE.
const { Op } = require("sequelize");

const config = require("../config/appConfig");
const db = require("../models");
const createInFlightSharer = require("./shareInFlight");

const NO_MATCH_ACCESSION = "__INVALID__";

// Longer caller lists are matched against the full genotyped list rather than
// being sent to the database as one very large IN clause.
const MAX_ACCESSION_LOOKUP = 10000;

const shareInFlight = createInFlightSharer();

const cleanAccession = (accession) =>
  String(accession || "")
    .replace(/"/g, "")
    .trim();

// Keeps the first spelling seen for each case-insensitive accession number.
const addUniqueAccessions = (targetMap, accessions) => {
  for (const accession of accessions) {
    const cleaned = cleanAccession(accession);
    const key = cleaned.toUpperCase();

    if (key && !targetMap.has(key)) targetMap.set(key, cleaned);
  }

  return targetMap;
};

const findInternalGenotypedAccessions = async (accessions = null) => {
  const rows = await db.SampleAccession.findAll({
    attributes: ["Accession", "Sample"],
    where: {
      Status: "Completed",
      Sample: { [Op.ne]: null },
      ...(accessions ? { Accession: { [Op.in]: accessions } } : {}),
    },
    order: [["id", "ASC"]],
    raw: true,
  });

  return addUniqueAccessions(
    new Map(),
    rows.filter((row) => row.Sample).map((row) => row.Accession),
  );
};

const getInternalGenotypedAccessionsForRequest = async (filterData) => {
  const requested = Array.isArray(filterData.accessionNumbers)
    ? filterData.accessionNumbers.map(cleanAccession)
    : [];

  if (requested.length === 0) {
    const all = await shareInFlight("all", () =>
      findInternalGenotypedAccessions(),
    );
    return [...all.values()];
  }

  const lookup = [...addUniqueAccessions(new Map(), requested).values()];
  if (lookup.length === 0) return [];

  const internal =
    lookup.length > MAX_ACCESSION_LOOKUP
      ? await shareInFlight("all", () => findInternalGenotypedAccessions())
      : await findInternalGenotypedAccessions(lookup);

  return requested.filter((accession) => internal.has(accession.toUpperCase()));
};

const restrictToAccessions = (filterData, accessions) => {
  const { genotyped: _genotyped, ...body } = filterData;

  return {
    ...body,
    accessionNumbers: accessions.length > 0 ? accessions : [NO_MATCH_ACCESSION],
  };
};

const restrictToGenesysGenotyped = (filterData) => {
  const { accessionNumbers: _accessionNumbers, ...body } = filterData;

  return { ...body, genotyped: true };
};

const build = async (filterData, fetchGenesysGenotypedAccessions) => {
  if (config.genotypeMappingSource === "genesys") {
    return restrictToGenesysGenotyped(filterData);
  }

  const internal = await getInternalGenotypedAccessionsForRequest(filterData);

  if (config.genotypeMappingSource === "internal") {
    return restrictToAccessions(filterData, internal);
  }

  // Both hybrid modes select the union of the two sources.
  if (internal.length === 0) return restrictToGenesysGenotyped(filterData);

  const genesys = await fetchGenesysGenotypedAccessions({
    ...filterData,
    genotyped: true,
  });
  const merged = addUniqueAccessions(new Map(), internal);
  addUniqueAccessions(merged, genesys);

  return restrictToAccessions(filterData, [...merged.values()]);
};

/**
 * Returns a copy of filterData restricted to genotyped accessions. Identical
 * concurrent calls share one result, so callers must not mutate it.
 *
 * fetchGenesysGenotypedAccessions(body) must return the accession numbers of
 * every Genesys accession matching body.
 */
const buildGenotypedRequestBody = (
  filterData,
  fetchGenesysGenotypedAccessions,
) =>
  shareInFlight(`body:${JSON.stringify(filterData)}`, () =>
    build(filterData, fetchGenesysGenotypedAccessions),
  );

module.exports = { buildGenotypedRequestBody };
