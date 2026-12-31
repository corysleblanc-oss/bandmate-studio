import type { z } from "zod/v4";

import { formFields } from "./tips";

const API = "https://api.stripe.com/v1";

/** BandBase's own Stripe key, or null while the owner has not added one. */
export function stripeKey(): string | null {
  return process.env["STRIPE_SECRET_KEY"]?.trim() || null;
}

export class StripeError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = "StripeError";
    this.status = status;
    this.code = code;
  }
}

interface Call<T extends z.ZodType> {
  key: string;
  method: "GET" | "POST";
  path: string;
  output: T;
  params?: Record<string, unknown>;
  // Acts on a band's connected account instead of BandBase's own.
  account?: string;
}

export async function stripe<T extends z.ZodType>({ key, method, path, output, params, account }: Call<T>): Promise<z.output<T>> {
  const body = new URLSearchParams(formFields(params ?? {}));
  const query = method === "GET" && body.size > 0 ? `?${body}` : "";
  const response = await fetch(`${API}${path}${query}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(account ? { "Stripe-Account": account } : {}),
      ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    ...(method === "POST" ? { body } : {}),
  });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (json as { error?: { code?: string; type?: string; message?: string } } | null)?.error;
    // Stripe's own wording stays in the server log; people see the app's.
    console.error("Stripe refused a call", method, path, response.status, error?.type, error?.code, error?.message);
    throw new StripeError(response.status, error?.code ?? error?.type ?? null, error?.message ?? "Stripe refused the call");
  }
  return output.parse(json);
}
