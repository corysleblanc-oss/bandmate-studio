import { Redirect } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { View } from "react-native";

import { usePlatformTabsOptions } from "@/components/native";
import { useBand } from "@/lib/band";
import { accent, accentTint, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const options = usePlatformTabsOptions();
  const { status, band } = useBand();
  if (status === "signed-out") return <Redirect href="/sign-in" />;
  if (status === "no-band") return <Redirect href="/join" />;
  if (status === "loading") return <View className="flex-1 bg-background" />;
  return (
    <NativeTabs key={band?.id} {...options} tintColor={accent} indicatorColor={accentTint} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
