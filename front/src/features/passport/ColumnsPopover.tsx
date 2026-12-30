import { ChevronDown, ChevronUp, Columns3 } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { DEFAULT_SELECTED_METADATA_COLUMNS, METADATA_COLUMNS } from "./columns";

const labels = new Map(METADATA_COLUMNS.map(({ id, label }) => [id, label]));
const LOCKED = "accessionNumber";

export function ColumnsPopover({
  columns,
  setColumns,
}: {
  columns: string[];
  setColumns: (next: string[]) => void;
}) {
  const hidden = METADATA_COLUMNS.filter(({ id }) => !columns.includes(id));
  const move = (index: number, by: number) => {
    const next = [...columns];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setColumns(next);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button>
          <Columns3 aria-hidden />
          Columns
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label="Columns">
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold">Shown</h3>
          <LinkButton onClick={() => setColumns(DEFAULT_SELECTED_METADATA_COLUMNS)}>
            Reset
          </LinkButton>
        </div>
        <ul className="mt-1">
          {columns.map((id, index) => (
            <li key={id} className="flex items-center gap-1">
              <label className="flex flex-1 items-center gap-2 py-1 text-[13.5px]">
                <Checkbox
                  checked
                  disabled={id === LOCKED}
                  onCheckedChange={() =>
                    setColumns(columns.filter((column) => column !== id))
                  }
                />
                {labels.get(id)}
              </label>
              {(
                [
                  [-1, "up", ChevronUp, index === 0],
                  [1, "down", ChevronDown, index === columns.length - 1],
                ] as const
              ).map(([by, direction, Icon, disabled]) => (
                <button
                  key={direction}
                  type="button"
                  disabled={disabled}
                  onClick={() => move(index, by)}
                  aria-label={`Move ${labels.get(id)} ${direction}`}
                  className="rounded p-1 text-muted-foreground enabled:hover:bg-muted enabled:hover:text-foreground disabled:opacity-30"
                >
                  <Icon className="size-3.5" aria-hidden />
                </button>
              ))}
            </li>
          ))}
        </ul>
        {hidden.length > 0 && (
          <>
            <div className="mt-3 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold">Hidden</h3>
              <LinkButton
                onClick={() =>
                  setColumns([...columns, ...hidden.map(({ id }) => id)])
                }
              >
                Show all
              </LinkButton>
            </div>
            <ul className="mt-1">
              {hidden.map(({ id, label }) => (
                <li key={id}>
                  <label className="flex items-center gap-2 py-1 text-[13.5px]">
                    <Checkbox
                      checked={false}
                      onCheckedChange={() => setColumns([...columns, id])}
                    />
                    {label}
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
