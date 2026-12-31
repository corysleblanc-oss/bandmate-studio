// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import { BigShouldersDisplay_800ExtraBold } from "@expo-google-fonts/big-shoulders-display";
import { useFonts } from "expo-font";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useLayoutEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import { isEmbeddedWeb, LovablePreviewSafeArea } from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { navigationThemes, useAppColorScheme } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";
import { LovableApiGate } from "../components/lovable-api-gate";
import { BandProvider } from "../lib/band";
// Loaded here so a join link's code is read before the first redirect drops it from the address.
import "../lib/invite-link";
// Loaded here for the same reason: an emailed link is read before the first redirect drops it.
import "../lib/email-link";
import { EmailLinkGate } from "../components/EmailLinkGate";
import { HomeScreenSetup } from "../components/HomeScreenSetup";
import { RemindersSync } from "../lib/reminders-sync";
import { palette } from "../lib/theme";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};


// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`)) ? group : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();
  // A font that fails to arrive must not keep the app blank: carry on with the system font.
  const [fontsLoaded, fontsFailed] = useFonts({ BigShouldersDisplay_800ExtraBold });
  const fontsReady = fontsLoaded || fontsFailed !== null;

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    if (Platform.OS !== "web") return;
    // BandBase is dark in both appearances; the preview may still carry an older app config.
    colorScheme.set("dark");
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  if (!entranceReady || !fontsReady) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style="light" />
                <ExpandHost>
                  <LovableApiGate>
                    <BandProvider>
                      <RemindersSync />
                      <Stack
                        screenOptions={{
                          headerShown: false,
                          ...platformStackOptions,
                          contentStyle: { backgroundColor: palette.dark.background },
                          headerStyle: { backgroundColor: palette.dark.background },
                          headerShadowVisible: false,
                          headerTintColor: palette.dark.primary,
                          headerTitleStyle: { color: palette.dark.foreground },
                          headerBackButtonDisplayMode: "minimal",
                        }}
                      >
                        <Stack.Screen name="(tabs)" options={{ title: "Back" }} />
                        <Stack.Screen name="sign-in" />
                        <Stack.Screen name="join" />
                        <Stack.Screen name="new-password" />
                        <Stack.Screen name="song/[id]" options={{ headerShown: true, title: "" }} />
                        <Stack.Screen name="song/edit" options={{ headerShown: true, title: "Song details" }} />
                        <Stack.Screen name="media/[id]" options={{ headerShown: true, title: "" }} />
                        <Stack.Screen name="add-lyrics" options={{ headerShown: true, title: "New lyrics" }} />
                        <Stack.Screen name="privacy" options={{ headerShown: true, title: "Privacy" }} />
                        <Stack.Screen name="money" options={{ headerShown: true, title: "Money" }} />
                        <Stack.Screen name="money-add" options={{ headerShown: true, title: "Add money" }} />
                        <Stack.Screen name="tip-jar" options={{ headerShown: true, title: "Tip jar" }} />
                      </Stack>
                      <EmailLinkGate />
                      <HomeScreenSetup />
                    </BandProvider>
                  </LovableApiGate>
                </ExpandHost>
                <ToastHost />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
