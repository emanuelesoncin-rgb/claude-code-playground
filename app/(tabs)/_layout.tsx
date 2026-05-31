import { Tabs, Redirect } from "expo-router";
import { useAuthStore } from "@/store/auth.store";

export default function TabsLayout() {
  const session = useAuthStore((s) => s.session);
  if (!session) return <Redirect href="/(auth)/sign-in" />;

  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: "#2563eb", headerShown: false }}>
      <Tabs.Screen name="index"     options={{ title: "Inicio",      tabBarIcon: () => null }} />
      <Tabs.Screen name="policies"  options={{ title: "Pólizas",     tabBarIcon: () => null }} />
      <Tabs.Screen name="claims"    options={{ title: "Siniestros",  tabBarIcon: () => null }} />
      <Tabs.Screen name="profile"   options={{ title: "Perfil",      tabBarIcon: () => null }} />
    </Tabs>
  );
}
