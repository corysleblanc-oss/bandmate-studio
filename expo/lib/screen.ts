import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";

/** Padding for a tab screen's scroll content: iPhone's native tab bar insets it itself. */
export function useTabScreenInsets(): { paddingTop: number; paddingBottom: number } {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  if (Platform.OS === "ios") return { paddingTop: 8, paddingBottom: 24 };
  return { paddingTop: insets.top + 12, paddingBottom: clearance + 24 };
}
