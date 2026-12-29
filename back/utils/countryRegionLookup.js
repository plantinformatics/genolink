const country2Region = require("../../shared-data/Country2Region.json");

// Genesys may return the ISO numeric code as "036" or as 36. These two maps
// give the same matches as comparing the zero-padded codes with ==: strings
// must match exactly and numbers match by value.
const byCode = new Map();
const byNumber = new Map();

for (const country of country2Region) {
  const code = country["country-code"];

  if (!byCode.has(code)) byCode.set(code, country);
  if (!byNumber.has(Number(code))) byNumber.set(Number(code), country);
}

const findCountryByCode = (code) =>
  typeof code === "number" ? byNumber.get(code) : byCode.get(code);

module.exports = findCountryByCode;
