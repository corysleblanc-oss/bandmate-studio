import { Platform, TurboModuleRegistry } from "react-native";
import type * as AudioModule from "react-native-audio-api";

export const Audio: typeof AudioModule | null = Platform.OS === "web" || TurboModuleRegistry?.get("AudioAPIModule") ? require("react-native-audio-api") : null;
