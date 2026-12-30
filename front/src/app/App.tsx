import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { BASE_PATH } from "@/config/basePath";
import { SelectionProvider } from "@/features/selection/SelectionProvider";
import store from "@/redux/store";
import { Shell } from "./Shell";

const ROUTER_BASE =
  import.meta.env.MODE === "development" ? "/dev" : BASE_PATH || "/";

export function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Passport data changes rarely; repeating a search in the same
            // visit does not need another request.
            staleTime: 5 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <SelectionProvider>
          <BrowserRouter basename={ROUTER_BASE}>
            <Shell />
          </BrowserRouter>
        </SelectionProvider>
      </QueryClientProvider>
    </Provider>
  );
}
