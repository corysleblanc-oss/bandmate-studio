import { Linking } from "react-native";

/** Opens a page outside the app, such as Stripe's setup pages. */
export function openLink(url: string): Promise<void> {
  return Linking.openURL(url).then(() => undefined);
}
