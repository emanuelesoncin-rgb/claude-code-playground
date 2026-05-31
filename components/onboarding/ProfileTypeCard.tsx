/**
 * ProfileTypeCard — tarjeta seleccionable de tipo de perfil.
 * Animación de escala al seleccionar con Reanimated.
 */

import { TouchableOpacity, View, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import type { ProfileType } from "@/store/onboarding.store";

interface ProfileOption {
  type:     ProfileType;
  icon:     string;
  title:    string;
  subtitle: string;
  perks:    string[];
}

export const PROFILE_OPTIONS: ProfileOption[] = [
  {
    type:     "individual",
    icon:     "🧑",
    title:    "Individual",
    subtitle: "Gestiono mis propios seguros",
    perks:    ["Pólizas personales", "Recordatorios individuales", "Documentos privados"],
  },
  {
    type:     "family",
    icon:     "👨‍👩‍👧‍👦",
    title:    "Familia",
    subtitle: "Gestiono seguros de mi hogar",
    perks:    ["Pólizas del hogar", "Hasta 6 miembros", "Recordatorios compartidos"],
  },
];

interface ProfileTypeCardProps {
  option:   ProfileOption;
  selected: boolean;
  onSelect: (type: ProfileType) => void;
}

export function ProfileTypeCard({ option, selected, onSelect }: ProfileTypeCardProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    scale.value = withSpring(0.96, { damping: 10 }, () => {
      scale.value = withSpring(1, { damping: 12 });
    });
    onSelect(option.type);
  };

  return (
    <Animated.View style={[styles.wrapper, animatedStyle]}>
      <TouchableOpacity
        style={[styles.card, selected && styles.cardSelected]}
        onPress={handlePress}
        activeOpacity={0.9}
      >
        {/* Check de selección */}
        <View style={[styles.checkCircle, selected && styles.checkCircleSelected]}>
          {selected && <Text style={styles.checkMark}>✓</Text>}
        </View>

        {/* Icono */}
        <Text style={styles.icon}>{option.icon}</Text>

        {/* Textos */}
        <Text style={[styles.title, selected && styles.titleSelected]}>{option.title}</Text>
        <Text style={styles.subtitle}>{option.subtitle}</Text>

        {/* Lista de ventajas */}
        <View style={styles.perks}>
          {option.perks.map((perk) => (
            <View key={perk} style={styles.perkRow}>
              <Text style={[styles.perkDot, selected && { color: "#2563eb" }]}>•</Text>
              <Text style={styles.perkText}>{perk}</Text>
            </View>
          ))}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper:           { flex: 1 },   // ocupa la mitad de la fila; sin esto la tarjeta (flex:1) colapsa a ancho 0
  card:              { flex: 1, backgroundColor: "#fff", borderRadius: 16, padding: 20, borderWidth: 2, borderColor: "#e5e7eb", position: "relative" },
  cardSelected:      { borderColor: "#2563eb", backgroundColor: "#f0f7ff", shadowColor: "#2563eb", shadowOpacity: 0.15, shadowRadius: 12, elevation: 4 },
  checkCircle:       { position: "absolute", top: 12, right: 12, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: "#d1d5db", alignItems: "center", justifyContent: "center" },
  checkCircleSelected:{ borderColor: "#2563eb", backgroundColor: "#2563eb" },
  checkMark:         { color: "#fff", fontSize: 14, fontWeight: "800" },
  icon:              { fontSize: 40, marginBottom: 12 },
  title:             { fontSize: 18, fontWeight: "700", color: "#111827", marginBottom: 4 },
  titleSelected:     { color: "#1d4ed8" },
  subtitle:          { fontSize: 13, color: "#6b7280", marginBottom: 14 },
  perks:             { gap: 6 },
  perkRow:           { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  perkDot:           { color: "#9ca3af", fontSize: 14, lineHeight: 20 },
  perkText:          { fontSize: 13, color: "#374151", flex: 1, lineHeight: 20 },
});
