/**
 * A join link (`/?join=CODE`) carries a band's invite code. It is read once at launch, before the app moves
 * to the sign-in screen and the address loses it, and kept until the person has joined.
 */
const KEY = "bandbase.join";

function clean(value: string | null): string {
  const code = (value ?? "").trim();
  return /^[A-Za-z0-9]{4,12}$/.test(code) ? code.toUpperCase() : "";
}

function stored(): string {
  try {
    return clean(window.localStorage.getItem(KEY));
  } catch {
    return "";
  }
}

let invite = "";
if (typeof window !== "undefined") {
  invite = clean(new URLSearchParams(window.location.search).get("join"));
  if (invite) {
    try {
      window.localStorage.setItem(KEY, invite);
    } catch {
      // Private browsing: the code still lasts until the page reloads.
    }
  } else invite = stored();
}

export function pendingInvite(): string {
  return invite;
}

export function forgetInvite(): void {
  invite = "";
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}
