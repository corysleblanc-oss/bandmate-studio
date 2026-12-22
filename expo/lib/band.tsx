import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { getBand, type GetBandOutput } from "./api.gen";
import { useSession } from "./supabase-auth";

export type Member = GetBandOutput["members"][number];
type Band = NonNullable<GetBandOutput["band"]>;

type BandState = {
  status: "loading" | "signed-out" | "no-band" | "ready" | "error";
  band: Band | null;
  members: Member[];
  myUserId: string | null;
  refresh: () => Promise<void>;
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
    return { status, band: data?.band ?? null, members: data?.members ?? [], myUserId: userId, refresh };
  }, [loading, userId, failed, data, refresh]);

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
