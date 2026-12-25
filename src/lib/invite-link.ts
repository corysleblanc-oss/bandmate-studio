/** The invite code a join link carries (`/?join=CODE`), or null when it holds none or something that is not a code. */
export function inviteCode(value: string | null | undefined): string | null {
  const code = (value ?? "").trim();
  return /^[A-Za-z0-9]{4,12}$/.test(code) ? code.toUpperCase() : null;
}
