import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/input";
import { cn, plural } from "@/lib/utils";
import {
  filtersForList,
  parseList,
  type Filters,
  type ListKind,
  type PastedList,
} from "./filters";

const KINDS: { kind: ListKind; label: string; example: string }[] = [
  {
    kind: "accessions",
    label: "Accession numbers",
    example: "AGG 10252 WHEA\nAGG 45492 CHIC",
  },
  { kind: "genotypeIds", label: "Genotype IDs", example: "One ID per line" },
  {
    kind: "preferredAliases",
    label: "Preferred aliases",
    example: "One alias per line",
  },
];

export function PasteListDialog({
  current,
  onApply,
  trigger,
}: {
  current: PastedList | null;
  onApply: (filters: Filters) => void;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ListKind>("accessions");
  const [text, setText] = useState("");
  const values = parseList(text);

  const onOpenChange = (next: boolean) => {
    if (next) {
      setKind(current?.kind ?? "accessions");
      setText(current?.values.join("\n") ?? "");
    }
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        title="Paste a list"
        description="Separate items with commas or new lines. The list replaces your current filters."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (values.length === 0) return;
            onApply(filtersForList({ kind, values }));
            setOpen(false);
          }}
        >
          <fieldset className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            <legend className="mb-1.5 text-[13px] font-medium">
              What is in the list?
            </legend>
            {KINDS.map((option) => (
              <label key={option.kind} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="list-kind"
                  checked={kind === option.kind}
                  onChange={() => setKind(option.kind)}
                  className="size-4 accent-primary"
                />
                {option.label}
              </label>
            ))}
          </fieldset>
          <textarea
            aria-label="List"
            rows={8}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={KINDS.find((option) => option.kind === kind)?.example}
            className={cn(inputClass, "mt-3 h-auto resize-y py-2 max-lg:h-auto")}
          />
          <label className="mt-3 block text-[13px]">
            <span className="font-medium">Or choose a text file</span>
            <input
              type="file"
              accept=".txt,.csv,.tsv,text/plain"
              className="mt-1 block w-full text-muted-foreground file:mr-3 file:h-[34px] file:cursor-pointer file:rounded-lg file:border file:border-input file:bg-background file:px-3 file:font-medium file:text-foreground"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (file) setText(parseList(await file.text()).join("\n"));
              }}
            />
          </label>
          <DialogFooter>
            <DialogClose asChild>
              <Button>Cancel</Button>
            </DialogClose>
            <Button type="submit" variant="primary" disabled={!values.length}>
              {values.length ? `Search ${plural(values.length, "item")}` : "Search"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
