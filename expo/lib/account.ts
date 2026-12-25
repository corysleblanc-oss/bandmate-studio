/** Account steps beyond plain sign-in: creating one, confirming its email and replacing a forgotten password. */
import { supabase } from "../integrations/supabase/client";
import { linkReturnAddress } from "./email-link";

/** Why a step failed, in the few cases the screen words differently. */
export function problemCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : "";
}

/**
 * "exists" means the address already has a confirmed account: no email is sent for those, so telling the
 * person to look for one would leave them waiting forever.
 */
export async function createAccount(email: string, password: string): Promise<"signed-in" | "confirm" | "exists"> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: linkReturnAddress() },
  });
  if (error) throw error;
  if (data.session) return "signed-in";
  return data.user && data.user.identities?.length === 0 ? "exists" : "confirm";
}

export async function resendConfirmation(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: linkReturnAddress() },
  });
  if (error) throw error;
}

export async function sendPasswordLink(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: linkReturnAddress() });
  if (error) throw error;
}

export async function saveNewPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}
