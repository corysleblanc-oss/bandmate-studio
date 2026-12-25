import { Redirect, router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { View } from "react-native";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { useBand } from "@/lib/band";
import { inviteToOffer } from "@/lib/invite-link";
import { accent, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const { status, band, bands } = useBand();

  // A join link opened by someone who already has a band offers the new band once.
  useEffect(() => {
    if (status !== "ready") return;
    if (inviteToOffer(bands.map((b) => b.inviteCode))) router.push({ pathname: "/join", params: { another: "1" } });
  }, [status, bands]);

  if (status === "signed-out") return <Redirect href="/sign-in" />;
  if (status === "no-band") return <Redirect href="/join" />;
  if (status === "loading") return <View className="flex-1 bg-background" />;
  return (
    <Tabs key={band?.id} screenOptions={{ headerShown: false, tabBarActiveTintColor: accent }} tabBar={(props) => <FloatingTabBar {...props} />}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.web }} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
