"use client";

import * as React from "react";
import { useSession } from "@/components/providers/auth-provider";
import { useToast } from "@/components/providers/toast-provider";
import {
  ANON_INSTALLS_OWNER,
  fetchUserInstalls,
  localInstallsOwner,
  readLocalInstallsFor,
  recordInstall,
  removeInstallRecord,
  removeLocalInstallFor,
  writeLocalInstallFor,
  type LocalInstall,
} from "@/lib/firestore";

/**
 * Installed-apps state = union of:
 *  - this-device records (localStorage, partitioned per account — the
 *    signed-in bucket is erased when that session ends, so a shared
 *    browser never shows the previous person's list), and
 *  - Firestore records keyed by the signed-in user's hashed id.
 * OnePass consent itself remains the source of truth — the App Center only
 * remembers that connecting succeeded here.
 */
export function useInstalled() {
  const session = useSession();
  const { toast } = useToast();
  const [localInstalls, setLocalInstalls] = React.useState<LocalInstall[]>([]);
  const [remoteAppIds, setRemoteAppIds] = React.useState<Set<string>>(new Set());

  const userHash = session.user?.userHash ?? null;
  const owner = localInstallsOwner(userHash);
  const ownerRef = React.useRef(owner);
  ownerRef.current = owner;

  React.useEffect(() => {
    setLocalInstalls(readLocalInstallsFor(owner));
    // Embedded-connect success happens in a modal without navigation, so
    // other useInstalled instances (cards on the same page) re-read local
    // state when any instance records or forgets an install.
    const resync = () => setLocalInstalls(readLocalInstallsFor(ownerRef.current));
    const onStorage = (event: StorageEvent) => {
      if (event.key?.startsWith("ac:installed-apps")) resync();
    };
    window.addEventListener("ac:installed-changed", resync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("ac:installed-changed", resync);
      window.removeEventListener("storage", onStorage);
    };
  }, [owner]);

  React.useEffect(() => {
    if (!userHash) {
      setRemoteAppIds(new Set());
      return;
    }
    let cancelled = false;
    fetchUserInstalls(userHash)
      .then((records) => {
        if (!cancelled) setRemoteAppIds(new Set(records.map((record) => record.appId)));
      })
      .catch(() => {
        // Firestore unreachable — device records still apply.
      });
    return () => {
      cancelled = true;
    };
  }, [userHash]);

  const installedIds = React.useMemo(() => {
    const ids = new Set(remoteAppIds);
    localInstalls.forEach((install) => ids.add(install.appId));
    return ids;
  }, [localInstalls, remoteAppIds]);

  /**
   * Remember a completed connect. `forUserHash` attributes the record to
   * the consenting account when it differs from the current App Center
   * session (embedded consent while signed out of the App Center itself).
   */
  const rememberInstall = React.useCallback(
    (appId: string, appName: string, forUserHash?: string) => {
      const targetOwner = forUserHash ? localInstallsOwner(forUserHash) : ownerRef.current;
      writeLocalInstallFor(targetOwner, { appId, name: appName, installedAt: new Date().toISOString() });
      if (targetOwner === ownerRef.current) setLocalInstalls(readLocalInstallsFor(targetOwner));
      window.dispatchEvent(new Event("ac:installed-changed"));
      if (targetOwner !== ANON_INSTALLS_OWNER) {
        void recordInstall(targetOwner.slice(2), appId).catch(() => {
          // Device record kept; sync can happen next visit.
        });
      }
    },
    [],
  );

  const forgetInstall = React.useCallback(
    async (appId: string, appName: string) => {
      const currentOwner = ownerRef.current;
      removeLocalInstallFor(currentOwner, appId);
      setLocalInstalls(readLocalInstallsFor(currentOwner));
      window.dispatchEvent(new Event("ac:installed-changed"));
      setRemoteAppIds((current) => {
        const next = new Set(current);
        next.delete(appId);
        return next;
      });
      if (currentOwner !== ANON_INSTALLS_OWNER) {
        await removeInstallRecord(currentOwner.slice(2), appId).catch(() => undefined);
      }
      toast(`Removed ${appName} from this device list. OnePass consent is unchanged — revoke it in OnePass Connected Apps if needed.`, "info");
    },
    [toast],
  );

  return { installedIds, localInstalls, rememberInstall, forgetInstall };
}
