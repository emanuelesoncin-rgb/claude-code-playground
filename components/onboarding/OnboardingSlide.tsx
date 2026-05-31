/**
 * OnboardingSlide — slide individual del carrusel de bienvenida.
 *
 * Animaciones con Reanimated:
 *  - Entrada: fade-in + slide-up del contenido
 *  - El icono flota con una animación loop suave
 */

import { useEffect } from "react";
import { View, Text, StyleSheet, Dimensions } from "react-native";
import Animated, {
  useSharedValue, useAnimatedStyle,
  withTiming, withRepeat, withSequence,
  withSpring, Easing, interpolate,
} from "react-native-reanimated";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export interface SlideData {
  icon:       string;
  title:      string;
  body:       string;
  highlight?: string;   // palabra clave resaltada en el body
  bg:         string;   // color de fondo del área del icono
  accent:     string;   // color de acento para título
}

interface OnboardingSlideProps {
  slide:   SlideData;
  visible: boolean;     // controla la animación de entrada
}

export function OnboardingSlide({ slide, visible }: OnboardingSlideProps) {
  // ── Animación de entrada ─────────────────────────────────────────────────
  const opacity    = useSharedValue(0);
  const translateY = useSharedValue(32);

  useEffect(() => {
    if (visible) {
      opacity.value    = withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) });
      translateY.value = withSpring(0, { damping: 18, stiffness: 120 });
    } else {
      opacity.value    = 0;
      translateY.value = 32;
    }
  }, [visible]);

  const contentStyle = useAnimatedStyle(() => ({
    opacity:   opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  // ── Animación flotante del icono ─────────────────────────────────────────
  const float = useSharedValue(0);

  useEffect(() => {
    float.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,  // infinite
      false
    );
  }, []);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(float.value, [0, 1], [0, -10]) }],
  }));

  // ── Renderizado del body con highlight ───────────────────────────────────
  const renderBody = () => {
    if (!slide.highlight) {
      return <Text style={styles.body}>{slide.body}</Text>;
    }
    const parts  = slide.body.split(slide.highlight);
    return (
      <Text style={styles.body}>
        {parts[0]}
        <Text style={[styles.bodyHighlight, { color: slide.accent }]}>{slide.highlight}</Text>
        {parts[1]}
      </Text>
    );
  };

  return (
    <View style={[styles.slide, { width: SCREEN_WIDTH }]}>
      {/* Área del icono con fondo de color */}
      <View style={[styles.iconArea, { backgroundColor: slide.bg }]}>
        <Animated.Text style={[styles.icon, iconStyle]}>{slide.icon}</Animated.Text>

        {/* Círculos decorativos */}
        <View style={[styles.circle1, { borderColor: slide.accent + "30" }]} />
        <View style={[styles.circle2, { borderColor: slide.accent + "18" }]} />
      </View>

      {/* Contenido textual */}
      <Animated.View style={[styles.content, contentStyle]}>
        <Text style={[styles.title, { color: slide.accent }]}>{slide.title}</Text>
        {renderBody()}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  slide:          { flex: 1, alignItems: "center" },
  iconArea:       { width: "100%", aspectRatio: 1.2, alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" },
  icon:           { fontSize: 96, zIndex: 2 },
  circle1:        { position: "absolute", width: 280, height: 280, borderRadius: 140, borderWidth: 1.5, zIndex: 1 },
  circle2:        { position: "absolute", width: 380, height: 380, borderRadius: 190, borderWidth: 1.5, zIndex: 1 },
  content:        { flex: 1, paddingHorizontal: 32, paddingTop: 32, alignItems: "center" },
  title:          { fontSize: 28, fontWeight: "800", textAlign: "center", marginBottom: 16, lineHeight: 34 },
  body:           { fontSize: 16, color: "#4b5563", textAlign: "center", lineHeight: 26 },
  bodyHighlight:  { fontWeight: "700" },
});
