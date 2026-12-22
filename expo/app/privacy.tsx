import { ScrollView, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { readable } from "@/lib/layout";

const PARTS = [
  ["What BandBase keeps", "Your email address and the name you choose, the days you mark as free or busy, the notes and events you add, and the songs, artwork, videos, lyrics and files you upload."],
  ["Who can see it", "Only the members of your band. Uploaded files are private to the band and are not public on the internet."],
  ["How songs are analyzed", "A song's key and tempo are worked out on your phone from the file you upload. The app never records with the microphone."],
  ["Deleting your data", "Delete my account on the Band tab removes your account, your availability and your notes. Songs and files you shared stay with the band until a member removes them."],
] as const;

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 32 }, readable]}
    >
      {PARTS.map(([title, body], i) => (
        <Text key={title} className={`text-[17px] leading-[24px] text-muted-foreground ${i > 0 ? "mt-inset" : ""}`}>
          <Text className="font-semibold text-foreground">{title}. </Text>
          {body}
        </Text>
      ))}
    </ScrollView>
  );
}
