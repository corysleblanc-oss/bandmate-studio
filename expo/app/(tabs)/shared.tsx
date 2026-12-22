import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { createMedia, deleteMedia, listMedia, type ListMediaOutput } from "@/lib/api.gen";
import { readBytes, uploadBytes } from "@/lib/files";
import { readable, useColumns } from "@/lib/layout";
import { useTabScreenInsets } from "@/lib/screen";
import { symbolProps } from "@/lib/symbols";
import { display, useThemeColors } from "@/lib/theme";
import { useUndoableDelete } from "@/lib/undo";

type Item = ListMediaOutput["items"][number];
type Kind = "artwork" | "video" | "lyrics" | "file";

const KINDS: { label: string; value: Kind }[] = [
  { label: "Artwork", value: "artwork" },
  { label: "Videos", value: "video" },
  { label: "Lyrics", value: "lyrics" },
  { label: "Files", value: "file" },
];
const ADD: Record<Kind, string> = { artwork: "Add artwork", video: "Add a video", lyrics: "Write lyrics", file: "Add a file" };
const EMPTY: Record<Kind, string> = {
  artwork: "Cover art, posters and photos the band shares show up here.",
  video: "Rehearsal clips and live videos the band shares show up here.",
  lyrics: "Lyrics the band writes show up here.",
  file: "Setlists, stage plots and anything else the band shares show up here.",
};
const PICK: Record<Exclude<Kind, "lyrics">, string[]> = { artwork: ["image/*"], video: ["video/*"], file: ["*/*"] };

export default function SharedScreen() {
  const c = useThemeColors();
  const pad = useTabScreenInsets();
  const toast = useToast();
  const undoable = useUndoableDelete();
  const columns = useColumns(150);
  const [kind, setKind] = useState<Kind>("artwork");
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems((await listMedia()).items);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const add = async () => {
    if (kind === "lyrics") return router.push("/add-lyrics");
    if (busy) return;
    const result = await DocumentPicker.getDocumentAsync({ type: PICK[kind], copyToCacheDirectory: true });
    const file = result.assets?.[0];
    if (result.canceled || !file) return;
    setBusy(true);
    try {
      const mime = file.mimeType ?? "application/octet-stream";
      const title = file.name.replace(/\.[A-Za-z0-9]+$/, "").replace(/[_-]+/g, " ").trim() || file.name;
      const { id, uploadUrl } = await createMedia({ kind, title, fileName: file.name, mime });
      try {
        if (!uploadUrl) throw new Error("No upload link");
        await uploadBytes(uploadUrl, await readBytes(file), mime);
      } catch (error) {
        await deleteMedia({ id }).catch(() => {});
        throw error;
      }
      await load();
      toast.show({ message: `${title} shared with the band` });
    } catch {
      toast.show({ message: "That didn't finish uploading. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const remove = (item: Item) =>
    undoable({
      message: `${item.title} removed`,
      hide: () => setItems((list) => list?.filter((i) => i.id !== item.id) ?? null),
      restore: () => void load(),
      commit: () => deleteMedia({ id: item.id }),
    });

  const shown = (items ?? []).filter((i) => i.kind === kind);
  const grid = kind === "artwork";
  const tile = columns.width;

  const header = (
    <View className="mb-inset gap-item">
      <View className="flex-row items-end px-margin">
        <Text accessibilityRole="header" className="flex-1 text-foreground" style={{ fontFamily: display, fontSize: 52, lineHeight: 60, letterSpacing: -0.5 }}>
          SHARED
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ADD[kind]}
          onPress={() => void add()}
          className="mb-[6px] h-[48px] w-[48px] items-center justify-center rounded-full bg-primary active:opacity-80"
          style={{ opacity: busy ? 0.4 : 1 }}
        >
          <SymbolView {...symbolProps("plus", { weight: "bold" })} size={22} tintColor={c.primaryForeground} />
        </Pressable>
      </View>
      <View className="px-margin">
        <SegmentedControl options={KINDS} value={kind} onChange={setKind} />
      </View>
      {busy ? (
        <View className="mx-margin rounded-control bg-primary/15 px-inset py-item" accessibilityLiveRegion="polite">
          <Text className="text-[15px] font-semibold leading-5 text-primary">Uploading…</Text>
        </View>
      ) : null}
    </View>
  );

  const empty =
    items === null && !failed ? (
      <View className="gap-item px-margin">
        {[0, 1, 2].map((i) => (
          <View key={i} className="h-[64px] rounded-control bg-muted" />
        ))}
      </View>
    ) : failed && items === null ? (
      <View className="items-start gap-item px-margin">
        <Text className="text-[17px] leading-[22px] text-foreground">Shared files didn't load.</Text>
        <Button variant="tinted" onPress={() => void load()}>
          Try again
        </Button>
      </View>
    ) : (
      <View className="items-start gap-item px-margin">
        <Text className="text-[17px] leading-[22px] text-muted-foreground">{EMPTY[kind]}</Text>
        <Button onPress={() => void add()}>{ADD[kind]}</Button>
      </View>
    );

  const open = (item: Item) => {
    if (item.kind === "artwork" || item.kind === "lyrics") {
      router.push({ pathname: "/media/[id]", params: { id: item.id } });
    } else if (item.url) {
      void WebBrowser.openBrowserAsync(item.url);
    }
  };

  return (
    <FlatList<Item>
      key={grid ? `grid-${columns.columns}` : "rows"}
      className="flex-1 bg-background"
      data={shown}
      keyExtractor={(item) => item.id}
      numColumns={grid ? columns.columns : 1}
      columnWrapperStyle={grid && columns.columns > 1 ? { gap: 12, paddingHorizontal: 20, marginBottom: 12 } : undefined}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[{ paddingTop: pad.paddingTop, paddingBottom: pad.paddingBottom }, readable]}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={c.primary}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
      ItemSeparatorComponent={grid ? undefined : () => <View className="ml-margin h-hairline bg-border" />}
      renderItem={({ item }) =>
        grid ? (
          <Pressable accessibilityRole="imagebutton" accessibilityLabel={item.title} onPress={() => open(item)} className="active:opacity-80" style={{ width: tile }}>
            <Image
              source={item.url ? { uri: item.url } : undefined}
              contentFit="cover"
              transition={200}
              style={{ width: tile, height: tile, borderRadius: 10, backgroundColor: c.muted, borderWidth: 1, borderColor: c.border }}
            />
            <Text className="mt-inline text-[13px] leading-[18px] text-muted-foreground" numberOfLines={1}>
              {item.title}
            </Text>
          </Pressable>
        ) : (
          <View className="min-h-[64px] flex-row items-center">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.title}`}
              onPress={() => open(item)}
              className="min-h-[64px] flex-1 flex-row items-center gap-item py-stack pl-margin active:bg-secondary"
            >
              <SymbolView
                {...symbolProps(item.kind === "video" ? "video" : item.kind === "lyrics" ? "note.text" : "doc")}
                size={22}
                tintColor={c.primary}
              />
              <View className="flex-1">
                <Text className="text-[17px] font-semibold leading-[22px] text-foreground">{item.title}</Text>
                <Text className="text-[15px] leading-5 text-muted-foreground" numberOfLines={1}>
                  {item.kind === "lyrics" ? (item.body ?? "").split("\n")[0] : `From ${item.addedBy}`}
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item.title}`}
              onPress={() => remove(item)}
              className="mr-[10px] h-[44px] w-[44px] items-center justify-center rounded-full active:bg-secondary"
            >
              <SymbolView {...symbolProps("trash")} size={18} tintColor={c.mutedForeground} />
            </Pressable>
          </View>
        )
      }
    />
  );
}
