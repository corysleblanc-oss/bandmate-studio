import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { getBand, type GetBandOutput, switchBand } from "./api.gen";
import { songsStore } from "./songs-store";
import { useSession } from "./supabase-auth";

export type Member = GetBandOutput["members"][number];
type Band = NonNullable<GetBandOutput["band"]>;

type BandState = {
  status: "loading" | "signed-out" | "no-band" | "ready" | "error";
  /** The band that is open now. */
  band: Band | null;
  /** Every band this person belongs to. */
  bands: Band[];
  members: Member[];
  myUserId: string | null;
  refresh: () => Promise<void>;
  /** Opens another of this person's bands; throws when it could not be opened. */
  switchTo: (bandId: string) => Promise<void>;
};

const BandContext = createContext<BandState | null>(null);

export function BandProvider({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const userId = session?.user.id ?? null;
  const [data, setData] = useState<GetBandOutput | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setFailed(false);
      setData(await getBand());
    } catch {
      setFailed(true);
    }
  }, []);

  const switchTo = useCallback(async (bandId: string) => {
    await switchBand({ bandId });
    // Nothing of the band just left may show under the new one.
    songsStore.reset();
    setFailed(false);
    setData(await getBand());
  }, []);

  useEffect(() => {
    setData(null);
    if (userId) void refresh();
  }, [userId, refresh]);

  const value = useMemo<BandState>(() => {
    const status = loading
      ? "loading"
      : !userId
        ? "signed-out"
        : failed
          ? "error"
          : !data || data.myUserId !== userId
            ? "loading"
            : data.band
              ? "ready"
              : "no-band";
    const band = data?.band ?? null;
    return { status, band, bands: data?.bands ?? (band ? [band] : []), members: data?.members ?? [], myUserId: userId, refresh, switchTo };
  }, [loading, userId, failed, data, refresh, switchTo]);

  return <BandContext.Provider value={value}>{children}</BandContext.Provider>;
}

export function useBand(): BandState {
  const value = useContext(BandContext);
  if (!value) throw new Error("useBand needs BandProvider");
  return value;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase() || "?";
}
