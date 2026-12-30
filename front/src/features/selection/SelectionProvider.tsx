import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useDispatch } from "react-redux";
import type { Accession } from "@/features/passport/api";
import {
  setCheckedAccessionNames,
  setCheckedAccessions,
  setResetTrigger,
  setSearchResults,
} from "@/redux/passport/passportActions";

/** Most accessions one genotype search accepts. */
export const SELECTION_LIMIT = 1000;

type Selection = {
  selected: ReadonlyMap<string, Accession>;
  setSelected: (rows: Accession[], isSelected: boolean) => void;
  clear: () => void;
};

const SelectionContext = createContext<Selection | null>(null);

/**
 * The accessions picked for a genotype search. They stay picked when the
 * filters change, so a selection can be built up over several searches.
 */
export function SelectionProvider({ children }: { children: ReactNode }) {
  const [selected, setMap] = useState<ReadonlyMap<string, Accession>>(
    () => new Map(),
  );

  const setSelected = useCallback((rows: Accession[], isSelected: boolean) => {
    setMap((current) => {
      const next = new Map(current);
      rows.forEach((row) =>
        isSelected
          ? next.set(row.accessionNumber, row)
          : next.delete(row.accessionNumber),
      );
      return next;
    });
  }, []);
  const clear = useCallback(() => setMap(new Map()), []);

  // The genotype screen still reads the selection from Redux.
  const dispatch = useDispatch();
  useEffect(() => {
    const rows = [...selected.values()];
    // Datasets already looked up belong to the previous selection.
    dispatch(setResetTrigger(true));
    dispatch(setSearchResults(rows));
    dispatch(
      setCheckedAccessions(
        Object.fromEntries(rows.map((row) => [row.accessionNumber, true])),
      ),
    );
    dispatch(
      setCheckedAccessionNames(
        Object.fromEntries(
          rows.map((row) => [row.accessionNumber, row.accessionName]),
        ),
      ),
    );
  }, [dispatch, selected]);

  const value = useMemo(
    () => ({ selected, setSelected, clear }),
    [selected, setSelected, clear],
  );
  return (
    <SelectionContext.Provider value={value}>
      {children}
    </SelectionContext.Provider>
  );
}

export function useSelection() {
  const value = useContext(SelectionContext);
  if (!value) throw new Error("useSelection needs a SelectionProvider");
  return value;
}
