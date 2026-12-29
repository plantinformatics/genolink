export const genesysServer = import.meta.env.GENESYS_SERVER;
const fallbackInstituteCodes = ["AUS165"];
// VITE_DEFAULT_INSTITUTE_CODE may contain one or more comma-separated
// institute codes (ex. "BEL084,CIV033,COL003"). Invalid codes are ignored.
const envInstituteCodes = [
  ...new Set(
    (import.meta.env.VITE_DEFAULT_INSTITUTE_CODE ?? "")
      .split(",")
      .map((code) => code.trim().toUpperCase())
      .filter((code) => /^[A-Z]{3}\d+$/.test(code)),
  ),
];

// Frozen to prevent accidental mutation: use a copy ([...array]) when it must
// be stored or modified.
export const defaultInstituteCodes = Object.freeze(
  envInstituteCodes.length > 0 ? envInstituteCodes : fallbackInstituteCodes,
);
export const platforms = import.meta.env.VITE_PLATFORM?.split(",") || ["Gigwa"];
export const REQUIRE_GIGWA_CREDENTIALS =
  import.meta.env.VITE_REQUIRE_GIGWA_CREDENTIALS === "true";
export const genotypeFilterDefault =
  import.meta.env.VITE_GENOTYPE_FILTER_STATUS?.trim().toLowerCase() === "yes";

const allowedGenotypeMappingSources = [
  "internal",
  "genesys",
  "hybrid_internal_first",
  "hybrid_genesys_first",
];

const defaultGenotypeMappingSource = "hybrid_internal_first";

export const genotypeMappingSource = allowedGenotypeMappingSources.includes(
  import.meta.env.GENOTYPE_MAPPING_SOURCE,
)
  ? import.meta.env.GENOTYPE_MAPPING_SOURCE
  : defaultGenotypeMappingSource;

export const searchBackgroundImage = import.meta.env.VITE_SEARCH_BACKGROUND_IMAGE?.trim() || "genolinkbg.webp";
