import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { useBand } from "@/lib/band";
import { accent, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const { status } = useBand();
  if (status === "signed-out") return <Redirect href="/sign-in" />;
  if (status === "no-band") return <Redirect href="/join" />;
  if (status === "loading") return <View className="flex-1 bg-background" />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: accent }} tabBar={(props) => <FloatingTabBar {...props} />}>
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
