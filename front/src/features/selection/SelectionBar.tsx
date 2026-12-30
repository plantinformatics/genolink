import { useMemo } from "react";
import { Dna } from "lucide-react";
import { toast } from "sonner";
import { Button, LinkButton } from "@/components/ui/button";
import {
  genotypeInfoFor,
  useGenotypeStatus,
} from "@/features/passport/useGenotypeStatus";
import { cn, formatNumber } from "@/lib/utils";
import { SELECTION_LIMIT, useSelection } from "./SelectionProvider";

export function SelectionBar({
  onGetGenotypes,
}: {
  onGetGenotypes: () => void;
}) {
  const { selected, setSelected, clear } = useSelection();
  const accessions = useMemo(() => [...selected.keys()], [selected]);
  useGenotypeStatus(accessions);

  const infos = accessions.map((accession) => genotypeInfoFor(accession));
  const loading = infos.some((info) => info.loading);
  const without = accessions.filter((_, i) => infos[i].ids.length === 0);
  const withData = accessions.length - without.length;
  const over = accessions.length - SELECTION_LIMIT;

  const remove = (rows: string[], message: string, action: () => void) => {
    const removed = rows.map((accession) => selected.get(accession)!);
    action();
    toast(message, {
      action: { label: "Undo", onClick: () => setSelected(removed, true) },
    });
  };

  return (
    <section
      aria-label="Selection"
      className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t px-4 py-2.5 text-[13.5px]"
    >
      <span className="tabular-nums">
        <strong className="font-semibold">
          {formatNumber(accessions.length)}
        </strong>{" "}
        of {formatNumber(SELECTION_LIMIT)} selected
      </span>
      <span
        className="h-1.5 w-28 overflow-hidden rounded-full bg-border max-sm:hidden"
        aria-hidden
      >
        <span
          className={cn(
            "block h-full rounded-full",
            over > 0 ? "bg-destructive" : "bg-brand",
          )}
          style={{
            width: `${Math.min(100, (accessions.length / SELECTION_LIMIT) * 100)}%`,
          }}
        />
      </span>
      {accessions.length === 0 ? (
        <span className="text-muted-foreground">
          Tick rows to get their genotype data
        </span>
      ) : (
        <>
          {over > 0 && (
            <span className="font-medium text-destructive" role="alert">
              {formatNumber(over)} over the limit
            </span>
          )}
          <span className="text-muted-foreground">
            {loading
              ? "Checking genotype data..."
              : without.length === 0
                ? "All have genotype data"
                : `${formatNumber(withData)} with genotype data`}
          </span>
          {!loading && without.length > 0 && withData > 0 && (
            <LinkButton
              onClick={() =>
                remove(
                  without,
                  `Removed ${formatNumber(without.length)} without genotype data`,
                  () =>
                    setSelected(
                      without.map((accession) => selected.get(accession)!),
                      false,
                    ),
                )
              }
            >
              Remove {formatNumber(without.length)} without data
            </LinkButton>
          )}
          <LinkButton
            onClick={() => remove(accessions, "Selection cleared", clear)}
          >
            Clear selection
          </LinkButton>
        </>
      )}
      <Button
        variant="primary"
        className="ml-auto"
        disabled={accessions.length === 0 || over > 0}
        onClick={onGetGenotypes}
      >
        <Dna aria-hidden />
        Get genotype data
      </Button>
    </section>
  );
}
