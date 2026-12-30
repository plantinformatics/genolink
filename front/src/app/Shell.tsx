import { lazy, Suspense, useState, type KeyboardEvent } from "react";
import { CircleHelp, Moon, Sun } from "lucide-react";
import { Toaster } from "sonner";
import { buttonVariants, Button, LinkButton } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import LoadingComponent from "@/components/LoadingComponent";
import { appSourceUrl, appVersionLabel } from "@/config/appVersion";
import { PassportScreen } from "@/features/passport/PassportScreen";
import { cn } from "@/lib/utils";
import { useDarkMode } from "./theme";

const GenotypeLoadError = () => (
  <p role="alert" className="text-destructive">
    The genotype screen could not be loaded. Check your connection and refresh
    the page.
  </p>
);
const GenotypeExplorer = lazy(() =>
  import("@/components/genotype/GenotypeExplorer").catch((error) => {
    console.error("Failed to load the genotype tab:", error);
    return { default: GenotypeLoadError };
  }),
);

const TABS = [
  { id: "passport", label: "Passport data" },
  { id: "genotype", label: "Genotype data" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const external = { target: "_blank", rel: "noopener noreferrer" };
const textLink = "text-link underline underline-offset-[3px]";

const About = () => (
  <Dialog>
    <DialogTrigger asChild>
      <LinkButton className="text-[12.5px]">About and partners</LinkButton>
    </DialogTrigger>
    <DialogContent
      title="About Genolink"
      description={
        <>
          The Australian Grains Genebank (AGG) Strategic Partnership is a $30M
          joint investment between the Victorian State Government and the Grains
          Research and Development Corporation (GRDC) that aims to unlock the
          genetic potential of plant genetic resources for the benefit of
          Australian grain growers.{" "}
          <a
            className={textLink}
            href="https://agriculture.vic.gov.au/crops-and-horticulture/the-australian-grains-genebank"
            {...external}
          >
            Learn more
          </a>
        </>
      }
    >
      <div className="mt-5 flex flex-wrap items-center justify-center gap-5 rounded-lg bg-white p-3">
        <img
          src="agriculture-victoria-logo.png"
          alt="Agriculture Victoria"
          className="h-14"
        />
        <img
          src="Australian-Grains-Genebank-logo.jpg"
          alt="Australian Grains Genebank"
          className="h-14"
        />
        <a href="https://grdc.com.au" {...external}>
          <img src="GRDC-logo.jpg" alt="GRDC" className="h-14" />
        </a>
      </div>
    </DialogContent>
  </Dialog>
);

export function Shell() {
  const [tab, setTab] = useState<TabId>("passport");
  // Once opened, the genotype screen stays mounted and keeps its state.
  const [genotypeOpened, setGenotypeOpened] = useState(false);
  const { isDark, toggle } = useDarkMode();

  const openTab = (next: TabId) => {
    if (next === "genotype") setGenotypeOpened(true);
    setTab(next);
  };

  const onTabKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const next = tab === "passport" ? "genotype" : "passport";
    openTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-6 border-b px-4.5 max-sm:gap-2 max-sm:px-3">
        <span className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <span className="flex size-7 items-center justify-center rounded-[7px] bg-[green]">
            <img src="Genolink.png" alt="" className="size-6 object-contain" />
          </span>
          <span className="max-sm:sr-only">Genolink</span>
        </span>
        <div
          role="tablist"
          aria-label="Data"
          className="flex self-stretch"
          onKeyDown={onTabKeyDown}
        >
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => openTab(id)}
              className={cn(
                "border-y-[3px] border-transparent px-3 font-medium text-muted-foreground hover:text-foreground focus-visible:outline-offset-[-3px] max-sm:px-2 max-sm:text-[13.5px]",
                tab === id && "border-b-brand text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-1">
          <a
            href="https://docs.plantinformatics.io/Genolink/user-guide/"
            {...external}
            className={buttonVariants({ variant: "ghost" })}
          >
            <CircleHelp aria-hidden />
            <span className="max-sm:sr-only">Help</span>
          </a>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggle}
            aria-label={isDark ? "Use light theme" : "Use dark theme"}
          >
            {isDark ? <Sun aria-hidden /> : <Moon aria-hidden />}
          </Button>
        </div>
      </header>

      <div
        id="panel-passport"
        role="tabpanel"
        aria-labelledby="tab-passport"
        hidden={tab !== "passport"}
        className="min-h-0 flex-1"
      >
        <PassportScreen onGetGenotypes={() => openTab("genotype")} />
      </div>
      <div
        id="panel-genotype"
        role="tabpanel"
        aria-labelledby="tab-genotype"
        hidden={tab !== "genotype"}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {genotypeOpened && (
          <Suspense fallback={<LoadingComponent />}>
            <GenotypeExplorer />
          </Suspense>
        )}
      </div>

      <footer className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-[12.5px] text-muted-foreground">
        <span>
          Passport data from{" "}
          <a className={textLink} href="https://www.genesys-pgr.org/" {...external}>
            Genesys-PGR
          </a>
          . By using Genolink you agree to their{" "}
          <a
            className={textLink}
            href="https://www.genesys-pgr.org/content/legal/terms"
            {...external}
          >
            terms and conditions
          </a>
          .
        </span>
        <span className="ml-auto flex items-center gap-4 max-sm:ml-0">
          <About />
          <a
            href={appSourceUrl}
            title={`View Genolink ${appVersionLabel} source code on GitHub`}
            className="hover:underline"
            {...external}
          >
            {appVersionLabel}
          </a>
        </span>
      </footer>
      <Toaster theme={isDark ? "dark" : "light"} position="bottom-center" />
    </div>
  );
}
