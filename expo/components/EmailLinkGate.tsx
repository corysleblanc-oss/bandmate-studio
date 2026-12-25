import { Redirect, usePathname } from "expo-router";
import { useEffect } from "react";

import { useToast } from "@/components/ui/Toast";
import { closeEmailLink, emailLinkKind, openEmailLink } from "@/lib/email-link";

/** Acts on an emailed link the app was opened with: signs a confirmed member in, or leads to a new password. */
export function EmailLinkGate() {
  const pathname = usePathname();
  const toast = useToast();

  useEffect(() => {
    if (emailLinkKind() !== "confirmed") return;
    void openEmailLink().then((ok) => {
      closeEmailLink();
      toast.show({
        message: ok ? "Email confirmed. You're signed in." : "That link has expired. Sign in, or ask for a new one.",
      });
    });
    // The link is read once at launch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (emailLinkKind() === "recovery" && pathname !== "/new-password") return <Redirect href="/new-password" />;
  return null;
}
