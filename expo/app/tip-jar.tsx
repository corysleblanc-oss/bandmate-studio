import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState, KeyboardAvoidingView, Linking, Platform, ScrollView, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QrCode } from "@/components/QrCode";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { ApiError, type GetPayoutsOutput, getPayouts, getTipPage, type SaveTipPageOutput, saveTipPage, startPayoutSetup } from "@/lib/api.gen";
import { useBand } from "@/lib/band";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { openLink } from "@/lib/open-link";
import { amountText, cleanLink, cleanSlug, LINKS, type LinkKind, tipAmounts } from "@/lib/tip-page";

const NO_LINKS = Object.fromEntries(LINKS.map((l) => [l.kind, ""])) as Record<LinkKind, string>;
const AMOUNT_LABELS = ["First tip amount", "Second tip amount", "Third tip amount", "Fourth tip amount"];

type Payouts = GetPayoutsOutput["status"] | "unknown";

// What the Payouts section says and offers for each place a band can be with Stripe.
const PAYOUTS: Record<string, { title: string; body: string; action?: string }> = {
  unknown: { title: "Couldn't check payouts", body: "Check your connection and try again." },
  unavailable: {
    title: "Not available yet",
    body: "Tipping hasn't been switched on for BandBase yet. Fans can still open your page and links.",
  },
  none: {
    title: "Not connected yet",
    body: "Set up a free Stripe account for the band so tips go straight to your bank. Stripe asks for a few details and takes its card fee from each tip. One member does this for the whole band.",
    action: "Set up payouts",
  },
  pending: {
    title: "Finish setup",
    body: "Stripe still needs a few details before fans can tip. If you just finished, it can take Stripe a minute to confirm.",
    action: "Finish setup",
  },
  ready: {
    title: "Ready for tips",
    body: "Fans can tip from your page now. Each tip goes to the band's Stripe account and shows up under Money.",
  },
};

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View className="gap-stack">
      <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase leading-[18px] text-muted-foreground">
        {title}
      </Text>
      {children}
      {hint ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{hint}</Text> : null}
    </View>
  );
}

export default function TipJarScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { band } = useBand();
  const bandName = band?.name ?? "";
  const [state, setState] = useState<"loading" | "failed" | "ready">("loading");
  const [slug, setSlug] = useState("");
  const [amounts, setAmounts] = useState(["5", "10", "20", ""]);
  const [thanks, setThanks] = useState("");
  const [links, setLinks] = useState(NO_LINKS);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The saved page's public address; null until the band has saved one.
  const [url, setUrl] = useState<string | null>(null);
  // Where the band stands with Stripe; null while the first answer is on its way.
  const [payouts, setPayouts] = useState<Payouts | null>(null);
  const [opening, setOpening] = useState(false);

  const checkPayouts = useCallback(async () => {
    try {
      setPayouts((await getPayouts()).status);
    } catch {
      setPayouts((known) => known ?? "unknown");
    }
  }, []);

  // A member comes back here from Stripe's setup pages, so the answer is asked for again each time.
  useFocusEffect(
    useCallback(() => {
      void checkPayouts();
      const sub = AppState.addEventListener("change", (next) => {
        if (next === "active") void checkPayouts();
      });
      return () => sub.remove();
    }, [checkPayouts]),
  );

  const setUpPayouts = async () => {
    setOpening(true);
    try {
      const { url: setupUrl } = await startPayoutSetup();
      await openLink(setupUrl);
    } catch (error) {
      toast.show({
        message:
          error instanceof ApiError && error.status === 409
            ? "Tipping isn't switched on for BandBase yet."
            : "Stripe setup didn't open. Try again in a moment.",
      });
    } finally {
      setOpening(false);
    }
  };

  // The fields show what was kept: the tidied link name, sorted amounts and full addresses.
  const fill = useCallback((page: SaveTipPageOutput) => {
    setUrl(page.url);
    setSlug(page.slug);
    setAmounts([0, 1, 2, 3].map((i) => (page.amountsCents[i] === undefined ? "" : amountText(page.amountsCents[i]))));
    setThanks(page.thankYou ?? "");
    const saved = { ...NO_LINKS };
    for (const link of page.links) if (link.kind in saved) saved[link.kind as LinkKind] = link.url;
    setLinks(saved);
  }, []);

  const share = async () => {
    if (!url) return;
    try {
      await Share.share({ message: `Tip ${bandName || "the band"} and find us online: ${url}` });
    } catch {
      toast.show({ message: url });
    }
  };

  const load = useCallback(async () => {
    setState("loading");
    try {
      const { page } = await getTipPage();
      if (page) {
        fill(page);
      } else {
        // A band that has not set its page up starts from its own name.
        setSlug(cleanSlug(bandName) ?? "");
      }
      setState("ready");
    } catch {
      setState("failed");
    }
  }, [bandName, fill]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    const name = cleanSlug(slug);
    if (!name) return setProblem("Give the link name at least 3 letters or numbers.");
    const amountsCents = tipAmounts(amounts);
    if (!amountsCents) return setProblem("Tip amounts need to be between $1 and $500, like 5 or 12.50.");
    const cleaned: { kind: LinkKind; url: string }[] = [];
    for (const { kind, label } of LINKS) {
      const url = cleanLink(kind, links[kind]);
      if (url === undefined) return setProblem(`The ${label} link doesn't look right. Paste the page's address, or clear the field.`);
      if (url) cleaned.push({ kind, url });
    }
    setBusy(true);
    setProblem(null);
    try {
      const note = thanks.trim();
      const page = await saveTipPage({ slug: name, amountsCents, links: cleaned, ...(note ? { thankYou: note } : {}) });
      fill(page);
      success();
      toast.show({ message: "Tip page saved" });
    } catch (error) {
      setProblem(
        error instanceof ApiError && error.status === 409
          ? "Another band already uses that link name. Try a different one."
          : "That didn't save. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (state !== "ready") {
    return (
      <View className="flex-1 bg-background px-margin pt-item" style={readable}>
        {state === "failed" ? (
          <View className="items-start gap-item">
            <Text className="text-[17px] leading-[22px] text-foreground">The tip page didn't load.</Text>
            <Button variant="tinted" onPress={() => void load()}>
              Try again
            </Button>
          </View>
        ) : (
          <View className="gap-group" accessibilityLabel="Loading the tip page">
            {[0, 1, 2].map((i) => (
              <View key={i} className="gap-stack">
                <View className="h-[14px] w-[120px] rounded-control bg-muted" />
                <View className="h-[48px] rounded-control bg-muted" />
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }

  const shown = cleanSlug(slug);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 32, gap: 32 }, readable]}
      >
        {url ? (
          <Section title="Your tip page" hint="Fans scan this with their phone camera. Take a screenshot to print it or put it on a poster.">
            <View className="items-center py-stack">
              <QrCode value={url} size={220} label="QR code for your tip page" />
            </View>
            <Text selectable className="text-center text-[15px] leading-5 text-foreground">
              {url.replace(/^https:\/\//, "")}
            </Text>
            <View className="mt-stack flex-row gap-stack">
              <Button className="min-h-[52px] flex-1" onPress={() => void share()}>
                Share link
              </Button>
              <Button variant="tinted" className="min-h-[52px] flex-1" onPress={() => void Linking.openURL(url)}>
                Open page
              </Button>
            </View>
          </Section>
        ) : (
          <Text className="text-[17px] leading-[22px] text-foreground">
            Fans scan a code at your show and land on {bandName ? `${bandName}'s` : "your band's"} page, where they can tip and follow you. Save your page to get its code.
          </Text>
        )}

        <Section title="Payouts">
          {payouts === null ? (
            <View className="gap-stack" accessibilityLabel="Checking payouts">
              <View className="h-[22px] w-[160px] rounded-control bg-muted" />
              <View className="h-[40px] rounded-control bg-muted" />
            </View>
          ) : (
            <>
              <Text className={`text-[17px] font-semibold leading-[22px] ${payouts === "ready" ? "text-primary" : "text-foreground"}`}>
                {(PAYOUTS[payouts] ?? PAYOUTS["unknown"])?.title}
              </Text>
              <Text className="text-[15px] leading-5 text-muted-foreground">{(PAYOUTS[payouts] ?? PAYOUTS["unknown"])?.body}</Text>
              {PAYOUTS[payouts]?.action ? (
                <Button className="mt-stack min-h-[52px]" onPress={() => void setUpPayouts()} disabled={opening}>
                  {opening ? "Opening Stripe…" : (PAYOUTS[payouts]?.action ?? "")}
                </Button>
              ) : null}
              {payouts === "pending" || payouts === "unknown" || !(payouts in PAYOUTS) ? (
                <Button variant="tinted" className="min-h-[52px]" onPress={() => void checkPayouts()}>
                  Check again
                </Button>
              ) : null}
            </>
          )}
        </Section>

        <Section title="Link name" hint={shown ? `Your page's address will end in /tip/${shown}` : "Letters, numbers and hyphens."}>
          <Input
            value={slug}
            onChangeText={setSlug}
            placeholder="your-band"
            accessibilityLabel="Link name"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={40}
          />
        </Section>

        <Section title="Suggested tips" hint="In dollars. Fans can also type their own amount. Leave one empty to show fewer.">
          <View className="flex-row gap-stack">
            {amounts.map((value, i) => (
              <Input
                key={i}
                value={value}
                onChangeText={(text) => setAmounts((list) => list.map((old, at) => (at === i ? text : old)))}
                placeholder="—"
                keyboardType="decimal-pad"
                accessibilityLabel={AMOUNT_LABELS[i] ?? "Tip amount"}
                maxLength={7}
                className="min-w-0 flex-1 px-2 text-center text-[17px]"
              />
            ))}
          </View>
        </Section>

        <Section title="Thank-you note" hint="Shown to fans after they tip.">
          <Input
            value={thanks}
            onChangeText={setThanks}
            placeholder="Thanks for keeping us on the road!"
            accessibilityLabel="Thank-you note"
            multiline
            maxLength={200}
            textAlignVertical="top"
            className="min-h-[88px]"
          />
        </Section>

        <Section title="Where fans can find you" hint="Empty ones stay off the page.">
          <View className="gap-item">
            {LINKS.map(({ kind, label, placeholder }) => (
              <View key={kind} className="gap-inline">
                <Text className="text-[15px] leading-5 text-foreground">{label}</Text>
                <Input
                  value={links[kind]}
                  onChangeText={(text) => setLinks((all) => ({ ...all, [kind]: text }))}
                  placeholder={placeholder}
                  accessibilityLabel={label}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  maxLength={300}
                />
              </View>
            ))}
          </View>
        </Section>

        <View className="gap-item">
          {problem ? <Text className="text-[15px] leading-5 text-destructive">{problem}</Text> : null}
          <Button className="min-h-[52px]" onPress={() => void save()} disabled={busy}>
            {busy ? "Saving…" : "Save tip page"}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
