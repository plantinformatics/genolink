import { useCallback, useRef, useState } from "react";
import {
  buildGenesysSelect,
  loadSelectedColumnsFromStorage,
  saveSelectedColumnsToStorage,
} from "./columns";

/** The table's columns in order, remembered in this browser. */
export function useColumns() {
  const [columns, setState] = useState<string[]>(loadSelectedColumnsFromStorage);
  const fields = useRef(new Set<string>());

  const setColumns = useCallback((next: string[]) => {
    if (next.length === 0) return;
    setState(next);
    saveSelectedColumnsToStorage(next);
  }, []);

  // Fields are only ever added, so hiding or moving a column requests nothing.
  buildGenesysSelect(columns)
    .split(",")
    .forEach((field) => fields.current.add(field));
  const select = [...fields.current].sort().join(",");

  return { columns, setColumns, select };
}
