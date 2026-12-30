import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { genesysApi } from "@/api/clients";
import { Button, LinkButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useSelection } from "@/features/selection/SelectionProvider";
import { formatNumber } from "@/lib/utils";
import type { Search } from "./api";
import { exportFields } from "./exportFields";

type FieldName = keyof typeof exportFields;
const ALWAYS: FieldName[] = ["Accession Number", "Country Code"];
const OPTIONAL = (Object.keys(exportFields) as FieldName[]).filter(
  (field) => !ALWAYS.includes(field),
);

export function ExportDialog({
  search,
  total,
}: {
  search: Search;
  total: number;
}) {
  const { selected } = useSelection();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"matching" | "selected">("matching");
  const [fields, setFields] = useState<Set<FieldName>>(() => new Set());
  const [isExporting, setIsExporting] = useState(false);

  const download = async () => {
    const rows = [...selected.values()];
    const institutes = [
      ...new Set(rows.map((row) => row.instituteCode).filter(Boolean)),
    ];
    // Ticked rows may come from searches that are no longer on screen.
    const { body, genotyped }: { body: object; genotyped: boolean } =
      scope === "selected"
        ? {
            body: {
              accessionNumbers: rows.map((row) => row.accessionNumber),
              ...(institutes.length > 0 && { institute: { code: institutes } }),
              historic: null,
            },
            genotyped: false,
          }
        : search;
    const mappings = Object.fromEntries(
      [...ALWAYS, ...OPTIONAL.filter((field) => fields.has(field))].map(
        (field) => [field, exportFields[field]],
      ),
    );

    setOpen(false);
    setIsExporting(true);
    try {
      await genesysApi.downloadFilteredData(body, mappings, genotyped);
      toast("Passport data exported");
    } catch {
      toast.error("The export failed. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setScope(selected.size > 0 ? "selected" : "matching");
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={isExporting || (total === 0 && selected.size === 0)}>
          {isExporting ? (
            <LoaderCircle className="animate-spin" aria-hidden />
          ) : (
            <Download aria-hidden />
          )}
          {isExporting ? "Exporting..." : "Export passport data"}
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Export passport data"
        description="Downloads a tab-separated file you can open in Excel."
      >
        <fieldset className="mt-4 space-y-2">
          <legend className="mb-1.5 text-[13px] font-medium">Rows</legend>
          {(
            [
              ["matching", `All ${formatNumber(total)} matching`, total],
              [
                "selected",
                `${formatNumber(selected.size)} selected`,
                selected.size,
              ],
            ] as const
          ).map(([value, label, count]) => (
            <label key={value} className="flex items-center gap-2">
              <input
                type="radio"
                name="export-rows"
                checked={scope === value}
                disabled={count === 0}
                onChange={() => setScope(value)}
                className="size-4 accent-primary"
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="mt-5 flex items-center justify-between">
          <h3 className="text-[13px] font-medium">Fields</h3>
          <LinkButton
            onClick={() =>
              setFields(
                new Set(fields.size === OPTIONAL.length ? [] : OPTIONAL),
              )
            }
          >
            {fields.size === OPTIONAL.length ? "Clear all" : "Select all"}
          </LinkButton>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-x-6">
          <label className="flex items-center gap-2 py-1 text-[13.5px]">
            <Checkbox checked disabled />
            Accession Number
          </label>
          {OPTIONAL.map((field) => (
            <label
              key={field}
              className="flex items-center gap-2 py-1 text-[13.5px]"
            >
              <Checkbox
                checked={fields.has(field)}
                onCheckedChange={(checked) => {
                  const next = new Set(fields);
                  if (checked) next.add(field);
                  else next.delete(field);
                  setFields(next);
                }}
              />
              {exportFields[field].tsvHeader}
            </label>
          ))}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button>Cancel</Button>
          </DialogClose>
          <Button
            variant="primary"
            onClick={download}
            disabled={(scope === "selected" ? selected.size : total) === 0}
          >
            <Download aria-hidden />
            Download
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
