import { Platform } from "react-native";

/** Fixed-width type, so chords written over a line stay over their words. */
export const chartFont = Platform.select({ ios: "Menlo", default: "monospace" });
