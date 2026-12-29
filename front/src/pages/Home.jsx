import { useEffect } from "react";
import GenesysApi from "../api/GenesysApi";
import SearchFilters from "../components/metadata/filters/SearchFilters";
import GenolinkInternalApi from "../api/GenolinkInternalApi";
import { useDispatch } from "react-redux";
import { setMetadataSelectedColumns } from "../redux/passport/passportActions";
import { loadSelectedColumnsFromStorage } from "../components/metadata/MetadataColumns";

export const genesysApi = new GenesysApi();
export const genolinkInternalApi = new GenolinkInternalApi();

const Home = () => {
  const dispatch = useDispatch();

  useEffect(() => {
    const saved = loadSelectedColumnsFromStorage();
    dispatch(setMetadataSelectedColumns(saved));
  }, [dispatch]);

  return <SearchFilters />;
};

export default Home;
