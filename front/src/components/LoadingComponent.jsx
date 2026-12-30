import { LoaderCircle } from "lucide-react";

const LoadingComponent = () => (
  <div
    role="status"
    className="flex items-center gap-2 py-3 text-muted-foreground"
  >
    <LoaderCircle className="size-5 animate-spin text-brand" aria-hidden />
    Loading...
  </div>
);

export default LoadingComponent;
