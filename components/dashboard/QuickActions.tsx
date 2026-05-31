/**
 * QuickActions — accesos directos del dashboard en grid 2×2.
 */

import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";

interface Action {
  icon:  string;
  label: string;
  route: string;
  color: string;
}

const ACTIONS: Action[] = [
  { icon: "➕", label: "Nueva póliza",    route: "/policies/new",  color: "#2563eb" },
  { icon: "📝", label: "Nuevo siniestro", route: "/claims/new",    color: "#d97706" },
  { icon: "📎", label: "Subir documento", route: "/policies",      color: "#7c3aed" },
  { icon: "🔔", label: "Recordatorios",   route: "/reminders",     color: "#16a34a" },
];

export function QuickActions() {
  const router = useRouter();
  return (
    <View style={styles.grid}>
      {ACTIONS.map((action) => (
        <TouchableOpacity
          key={action.label}
          style={styles.item}
          onPress={() => router.push(action.route as any)}
          activeOpacity={0.75}
        >
          <View style={[styles.iconBox, { backgroundColor: action.color + "15" }]}>
            <Text style={styles.icon}>{action.icon}</Text>
          </View>
          <Text style={styles.label}>{action.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid:    { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 20 },
  item:    { width: "47%", backgroundColor: "#fff", borderRadius: 12, padding: 14, alignItems: "center", shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  icon:    { fontSize: 22 },
  label:   { fontSize: 13, fontWeight: "600", color: "#374151", textAlign: "center" },
});
