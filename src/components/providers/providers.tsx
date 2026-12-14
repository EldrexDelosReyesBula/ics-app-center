"use client";

import * as React from "react";
import { SWRConfig } from "swr";
import { AuthProvider } from "./auth-provider";
import { ThemeProvider } from "./theme-provider";
import { ToastProvider } from "./toast-provider";

/** Client provider stack: theme → toasts → auth (OnePass SDK) → SWR defaults. Toasts sit outside auth so session endings can announce themselves. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <SWRConfig value={{ dedupingInterval: 60000, revalidateOnFocus: false }}>{children}</SWRConfig>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
