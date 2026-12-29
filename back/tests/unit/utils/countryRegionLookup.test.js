const country2Region = require("../../../../shared-data/Country2Region.json");
const findCountryByCode = require("../../../utils/countryRegionLookup");

const originalLookup = (code) =>
  country2Region.find((country) => country["country-code"] == code);

describe("findCountryByCode", () => {
  it("matches the original loose comparison", () => {
    const codes = [undefined, null, "", " ", NaN, "4", "04", "004", "abc"];

    for (let i = -1; i <= 1000; i += 1) {
      codes.push(i, String(i), String(i).padStart(3, "0"));
    }

    codes.forEach((code) => {
      expect(findCountryByCode(code)).toBe(originalLookup(code));
    });
  });
});
