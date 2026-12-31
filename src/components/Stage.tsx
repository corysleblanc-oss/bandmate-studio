import type { ReactNode } from "react";

/** The dark stage every page for people without an account stands on. */
export function Stage({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-stage text-stage-ink">
      <div className="mx-auto w-full max-w-md px-5 pt-14 pb-12">{children}</div>
    </main>
  );
}
