import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { deleteMedia, listMedia, type ListMediaOutput } from "@/lib/api.gen";
import { readable, READABLE_WIDTH } from "@/lib/layout";
import { display } from "@/lib/theme";

type Item = ListMediaOutput["items"][number];

export default function MediaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const [item, setItem] = useState<Item | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    try {
      setFailed(false);
      const { items } = await listMedia();
      setItem(items.find((i) => i.id === id) ?? null);
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async () => {
    if (!item) return;
    try {
      await deleteMedia({ id: item.id });
      toast.show({ message: `${item.title} removed` });
      router.back();
    } catch {
      toast.show({ message: "Couldn't remove it. Try again." });
    }
  };

  if (!item) {
    return (
      <View className="flex-1 bg-background px-margin pt-group">
        {item === undefined && !failed ? (
          <View className="h-[240px] rounded-control bg-muted" />
        ) : (
          <View className="items-start gap-item">
            <Text className="text-[17px] leading-[22px] text-foreground">{failed ? "This didn't load." : "This is no longer here."}</Text>
            <Button variant="tinted" onPress={() => (failed ? void load() : router.back())}>
              {failed ? "Try again" : "Go back"}
            </Button>
          </View>
        )}
      </View>
    );
  }

  const side = Math.min(width, READABLE_WIDTH) - 40;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 32 }, readable]}
    >
      <Stack.Screen options={{ title: item.kind === "lyrics" ? "Lyrics" : "Artwork" }} />
      <HeaderActions actions={[{ icon: "trash", label: "Remove", onPress: () => setConfirming(true) }]} />
      {item.kind === "artwork" && item.url ? (
        <Image
          source={{ uri: item.url }}
          contentFit="contain"
          transition={200}
          accessibilityLabel={item.title}
          style={{ width: side, height: side, borderRadius: 10 }}
        />
      ) : null}
      <Text accessibilityRole="header" className="mt-inset text-foreground" style={{ fontFamily: display, fontSize: 34, lineHeight: 40 }}>
        {item.title.toUpperCase()}
      </Text>
      <Text className="mt-inline text-[13px] leading-[18px] text-muted-foreground">From {item.addedBy}</Text>
      {item.body ? <Text className="mt-inset text-[17px] leading-[26px] text-foreground">{item.body}</Text> : null}
      {confirming ? (
        <View className="mt-group gap-stack">
          <Text className="text-[15px] leading-5 text-muted-foreground">This removes it for the whole band and can't be undone.</Text>
          <View className="flex-row gap-stack">
            <Button className="flex-1 bg-destructive active:bg-destructive/90" onPress={() => void remove()}>
              Remove for everyone
            </Button>
            <Button variant="ghost" onPress={() => setConfirming(false)}>
              Keep
            </Button>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}
