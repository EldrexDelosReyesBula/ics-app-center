"use client";

import * as React from "react";
import { SWRConfig } from "swr";
import { AuthProvider } from "./auth-provider";
import { ThemeProvider } from "./theme-provider";
import { ToastProvider } from "./toast-provider";

/** Client provider stack: theme → auth (OnePass SDK) → toasts → SWR defaults. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <SWRConfig value={{ dedupingInterval: 60000, revalidateOnFocus: false }}>{children}</SWRConfig>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
