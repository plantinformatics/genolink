// What the genotype screen reads about the passport selection. The passport
// screen itself no longer uses Redux; SelectionProvider writes these.
const initialState = {
  searchResults: [],
  checkedAccessions: {},
  checkedAccessionNames: {},
  resetTrigger: false,
  platform: "Gigwa",
};

const passportReducer = (state = initialState, action) => {
  switch (action.type) {
    case "SET_CHECKED_ACCESSION_NAMES":
      return { ...state, checkedAccessionNames: action.payload };
    case "SET_CHECKED_ACCESSIONS":
      return { ...state, checkedAccessions: action.payload };
    case "SET_SEARCH_RESULTS":
      return { ...state, searchResults: action.payload };
    case "SET_RESET_TRIGGER":
      return { ...state, resetTrigger: action.payload };
    case "SET_PLATFORM":
      return { ...state, platform: action.payload };
    default:
      return state;
  }
};

export default passportReducer;
