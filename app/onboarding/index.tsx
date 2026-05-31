/**
 * Pantalla principal de onboarding.
 *
 * Pasos (step 0–5):
 *  0–3  Slides de bienvenida (carrusel deslizable + swipe)
 *  4    Configuración de perfil (nombre + tipo individual/familia)
 *  5    Permisos de notificaciones push
 *  6    Guía para añadir la primera póliza
 *
 * Navegación: botones "Siguiente" / swipe horizontal entre slides.
 * El botón "Saltar" siempre visible (excepto en paso 6).
 */

import { useRef, useState, useCallback } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Dimensions, SafeAreaView, KeyboardAvoidingView, Platform,
  TextInput,
} from "react-native";
import Animated, {
  useSharedValue, useAnimatedStyle,
  withTiming, withSpring, Easing,
  interpolate, Extrapolation,
} from "react-native-reanimated";

import { OnboardingProgress }          from "@/components/onboarding/OnboardingProgress";
import { OnboardingSlide, SlideData }  from "@/components/onboarding/OnboardingSlide";
import { ProfileTypeCard, PROFILE_OPTIONS } from "@/components/onboarding/ProfileTypeCard";
import { NotificationPermissionCard } from "@/components/onboarding/NotificationPermissionCard";
import { FirstPolicyGuide }           from "@/components/onboarding/FirstPolicyGuide";
import { useOnboarding }              from "@/hooks/useOnboarding";
import { useAuthStore }               from "@/store/auth.store";
import type { ProfileType }           from "@/store/onboarding.store";

const { width: W } = Dimensions.get("window");

// ── Datos de los slides ───────────────────────────────────────────────────────

const SLIDES: SlideData[] = [
  {
    icon:      "🛡️",
    title:     "Bienvenido a SeguroSmart",
    body:      "Todos tus seguros, documentos y vencimientos en un solo lugar. Siempre a mano.",
    highlight: "un solo lugar",
    bg:        "#eff6ff",
    accent:    "#1d4ed8",
  },
  {
    icon:      "⏰",
    title:     "Nunca pierdas un vencimiento",
    body:      "Te avisamos a los 60, 30 y 7 días antes de que venza cada póliza. Sin sorpresas.",
    highlight: "60, 30 y 7 días",
    bg:        "#fefce8",
    accent:    "#b45309",
  },
  {
    icon:      "📎",
    title:     "Documentos siempre contigo",
    body:      "Sube contratos y recibos en PDF o foto. Acceso seguro desde cualquier dispositivo.",
    highlight: "Acceso seguro",
    bg:        "#f0fdf4",
    accent:    "#15803d",
  },
  {
    icon:      "🗂️",
    title:     "Gestiona siniestros fácilmente",
    body:      "Abre y sigue el estado de tus reclamaciones paso a paso. RGPD by design.",
    highlight: "RGPD by design",
    bg:        "#fdf4ff",
    accent:    "#7e22ce",
  },
];

const TOTAL_SLIDES = SLIDES.length;
// Steps totales: slides + perfil + notificaciones + primera póliza
const TOTAL_STEPS  = TOTAL_SLIDES + 3;

// ── Componente principal ──────────────────────────────────────────────────────

export default function OnboardingScreen() {
  const {
    setProfileType, profileType,
    finishOnboarding, skipOnboarding, goToAddPolicy,
  } = useOnboarding();

  const { profile, updateProfile } = useAuthStore();

  const [step,      setStep]      = useState(0);
  const [fullName,  setFullName]  = useState(profile?.full_name ?? "");
  const [nameError, setNameError] = useState("");
  const scrollRef = useRef<ScrollView>(null);

  // Animación del botón "Siguiente"
  const btnScale = useSharedValue(1);
  const btnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: btnScale.value }],
  }));

  // ── Navegación ──────────────────────────────────────────────────────────

  const goToStep = useCallback((nextStep: number) => {
    setStep(nextStep);
    // Scroll del carrusel para los slides
    if (nextStep < TOTAL_SLIDES) {
      scrollRef.current?.scrollTo({ x: nextStep * W, animated: true });
    }
  }, []);

  const handleNext = useCallback(() => {
    btnScale.value = withSpring(0.94, { damping: 8 }, () => {
      btnScale.value = withSpring(1, { damping: 10 });
    });

    // Validación en el paso de perfil
    if (step === TOTAL_SLIDES) {
      if (fullName.trim().length < 2) {
        setNameError("Introduce tu nombre (mínimo 2 caracteres).");
        return;
      }
      setNameError("");
      if (fullName.trim() !== profile?.full_name) {
        updateProfile({ full_name: fullName.trim() });
      }
    }

    if (step < TOTAL_STEPS - 1) goToStep(step + 1);
    else finishOnboarding();
  }, [step, fullName, profile]);

  // ── Detección de swipe en el carrusel ────────────────────────────────────

  const handleScrollEnd = useCallback((e: any) => {
    const newIndex = Math.round(e.nativeEvent.contentOffset.x / W);
    if (newIndex !== step && newIndex < TOTAL_SLIDES) {
      setStep(newIndex);
    }
  }, [step]);

  // ── Render por step ──────────────────────────────────────────────────────

  const isSlide    = step < TOTAL_SLIDES;
  const isProfile  = step === TOTAL_SLIDES;
  const isNotif    = step === TOTAL_SLIDES + 1;
  const isPolicy   = step === TOTAL_SLIDES + 2;
  const showSkip   = !isPolicy;
  const isLastSlide = step === TOTAL_SLIDES - 1;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* ── Cabecera ─────────────────────────────────────────────────── */}
        <View style={styles.topBar}>
          {/* Dots de progreso (solo durante slides) */}
          {isSlide ? (
            <OnboardingProgress total={TOTAL_SLIDES} current={step} />
          ) : (
            <View style={styles.stepCounter}>
              <Text style={styles.stepCounterText}>
                Paso {step - TOTAL_SLIDES + 1} de {TOTAL_STEPS - TOTAL_SLIDES}
              </Text>
            </View>
          )}

          {showSkip && (
            <TouchableOpacity onPress={skipOnboarding} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={styles.skipText}>Saltar</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ── Contenido ────────────────────────────────────────────────── */}
        <View style={styles.content}>

          {/* SLIDES de bienvenida */}
          {isSlide && (
            <ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleScrollEnd}
              scrollEventThrottle={16}
              style={{ flex: 1 }}
            >
              {SLIDES.map((slide, i) => (
                <OnboardingSlide key={slide.title} slide={slide} visible={step === i} />
              ))}
            </ScrollView>
          )}

          {/* PASO: Configuración de perfil */}
          {isProfile && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Cuéntanos sobre ti</Text>
              <Text style={styles.stepSubtitle}>Personalizamos la app según tu perfil.</Text>

              {/* Nombre */}
              <Text style={styles.inputLabel}>Tu nombre</Text>
              <TextInput
                style={[styles.nameInput, nameError ? styles.nameInputError : null]}
                value={fullName}
                onChangeText={(v) => { setFullName(v); setNameError(""); }}
                placeholder="Ana García"
                placeholderTextColor="#9ca3af"
                autoCapitalize="words"
                autoFocus
                returnKeyType="done"
              />
              {nameError ? <Text style={styles.inputError}>{nameError}</Text> : null}

              {/* Tipo de perfil */}
              <Text style={[styles.inputLabel, { marginTop: 20 }]}>Tipo de perfil</Text>
              <View style={styles.profileCards}>
                {PROFILE_OPTIONS.map((opt) => (
                  <ProfileTypeCard
                    key={opt.type}
                    option={opt}
                    selected={profileType === opt.type}
                    onSelect={setProfileType}
                  />
                ))}
              </View>
            </View>
          )}

          {/* PASO: Notificaciones */}
          {isNotif && (
            <View style={styles.stepContent}>
              <NotificationPermissionCard
                onGranted={() => goToStep(step + 1)}
                onSkipped={() => goToStep(step + 1)}
              />
            </View>
          )}

          {/* PASO: Primera póliza */}
          {isPolicy && (
            <View style={styles.stepContent}>
              <FirstPolicyGuide
                onAddPolicy={goToAddPolicy}
                onSkip={finishOnboarding}
              />
            </View>
          )}
        </View>

        {/* ── Botón principal (visible en slides y perfil) ─────────────── */}
        {(isSlide || isProfile) && (
          <View style={styles.footer}>
            <Animated.View style={btnStyle}>
              <TouchableOpacity
                style={styles.nextBtn}
                onPress={handleNext}
                activeOpacity={0.85}
              >
                <Text style={styles.nextBtnText}>
                  {isLastSlide ? "Empezar →" : isSlide ? "Siguiente →" : "Continuar →"}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:             { flex: 1, backgroundColor: "#fff" },
  topBar:           { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 24, paddingTop: 12, paddingBottom: 8, minHeight: 44 },
  stepCounter:      { backgroundColor: "#f3f4f6", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  stepCounterText:  { fontSize: 12, color: "#6b7280", fontWeight: "600" },
  skipText:         { color: "#9ca3af", fontSize: 14, fontWeight: "500" },
  content:          { flex: 1 },
  stepContent:      { flex: 1, paddingHorizontal: 24, paddingTop: 24 },
  stepTitle:        { fontSize: 28, fontWeight: "800", color: "#111827", marginBottom: 8 },
  stepSubtitle:     { fontSize: 15, color: "#6b7280", lineHeight: 22, marginBottom: 28 },
  inputLabel:       { fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 8 },
  nameInput:        { borderWidth: 1.5, borderColor: "#d1d5db", borderRadius: 10, padding: 14, fontSize: 16, color: "#111827" },
  nameInputError:   { borderColor: "#ef4444", backgroundColor: "#fff5f5" },
  inputError:       { color: "#ef4444", fontSize: 12, marginTop: 4 },
  profileCards:     { flexDirection: "row", gap: 12 },
  footer:           { paddingHorizontal: 24, paddingBottom: 32, paddingTop: 12 },
  nextBtn:          { backgroundColor: "#2563eb", borderRadius: 12, paddingVertical: 16, alignItems: "center" },
  nextBtnText:      { color: "#fff", fontSize: 16, fontWeight: "700", letterSpacing: 0.3 },
});
