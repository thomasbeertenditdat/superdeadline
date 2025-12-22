import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  Modal,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  cancelAnimation,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAudioRecorder, RecordingPresets, AudioModule } from "expo-audio";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import { getTranslation } from "@/lib/translations";
import type { LanguageCode } from "@/lib/types";
import * as VoiceService from "@/lib/voiceRecordingService";

interface VoiceModeModalProps {
  visible: boolean;
  onClose: () => void;
  onTranscript: (text: string) => void;
  language: LanguageCode;
}

type VoiceState = "idle" | "listening" | "processing" | "error" | "permission_denied";

export function VoiceModeModal({
  visible,
  onClose,
  onTranscript,
  language,
}: VoiceModeModalProps) {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<VoiceState>("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [lastTranscript, setLastTranscript] = useState<string>("");
  const [canAskAgain, setCanAskAgain] = useState(true);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.5);

  const t = useCallback(
    (key: Parameters<typeof getTranslation>[1]) => getTranslation(language, key),
    [language]
  );

  useEffect(() => {
    if (state === "listening") {
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.3, { duration: 800, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
      pulseOpacity.value = withRepeat(
        withSequence(
          withTiming(0.3, { duration: 800, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.7, { duration: 800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else {
      cancelAnimation(pulseScale);
      cancelAnimation(pulseOpacity);
      pulseScale.value = withTiming(1);
      pulseOpacity.value = withTiming(0.5);
    }
  }, [state, pulseScale, pulseOpacity]);

  useEffect(() => {
    if (!visible) {
      setState("idle");
      setLastTranscript("");
      setErrorMessage("");
      VoiceService.cleanupRecording();
    }
  }, [visible]);

  const checkPermission = async (): Promise<boolean> => {
    try {
      const permission = await AudioModule.getRecordingPermissionsAsync();
      if (permission.granted) return true;
      
      setCanAskAgain(permission.canAskAgain ?? true);
      
      if (permission.canAskAgain) {
        const result = await AudioModule.requestRecordingPermissionsAsync();
        if (result.granted) return true;
      }
      
      setState("permission_denied");
      return false;
    } catch (error) {
      console.error("Permission check error:", error);
      setState("permission_denied");
      return false;
    }
  };

  const setupAudioMode = async () => {
    try {
      await AudioModule.setAudioModeAsync({
        allowsRecording: true,
      });
    } catch (error) {
      console.log("Audio mode setup error (non-critical):", error);
    }
  };

  const handleStartListening = async () => {
    if (state === "listening" || state === "processing") return;

    const hasPermission = await checkPermission();
    if (!hasPermission) return;

    await setupAudioMode();

    setState("listening");
    setErrorMessage("");
    
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    try {
      console.log("Preparing to record...");
      await audioRecorder.prepareToRecordAsync();
      console.log("Starting recording...");
      audioRecorder.record();
      console.log("Recording started, isRecording:", audioRecorder.isRecording);
    } catch (error) {
      console.error("Start recording error:", error);
      console.error("Error details:", JSON.stringify(error, Object.getOwnPropertyNames(error)));
      setState("error");
      setErrorMessage("Could not start recording");
    }
  };

  const handleStopListening = async () => {
    if (state !== "listening") return;

    setState("processing");
    
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    try {
      const recordingStartTime = Date.now();
      const stopResult = await (audioRecorder.stop() as Promise<string | undefined>);
      const uri = stopResult || audioRecorder.uri;
      
      console.log("Recording stopped, URI:", uri);
      
      if (!uri) {
        throw new Error("No audio recorded");
      }

      const result = await VoiceService.transcribeAudio(uri, language);
      
      if (result.text && result.text.trim()) {
        setLastTranscript(result.text);
        onTranscript(result.text);
        
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        
        setState("idle");
      } else {
        throw new Error("No speech detected");
      }
    } catch (error) {
      console.error("Transcription error:", error);
      setState("error");
      setErrorMessage(error instanceof Error ? error.message : "Transcription failed");
      
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    }
  };

  const handleOpenSettings = async () => {
    if (Platform.OS !== "web") {
      try {
        await Linking.openSettings();
      } catch (error) {
      }
    }
  };

  const handleRetry = () => {
    setState("idle");
    setErrorMessage("");
  };

  const pulseAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  const getStateMessage = () => {
    switch (state) {
      case "idle":
        return t("tapToSpeak");
      case "listening":
        return t("listening");
      case "processing":
        return t("transcribing");
      case "error":
        return errorMessage || t("error");
      case "permission_denied":
        return t("microphonePermissionRequired");
      default:
        return "";
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
        <View style={[styles.header, { paddingTop: insets.top + Spacing.md }]}>
          <Pressable
            style={[styles.closeButton, { backgroundColor: theme.surfaceSecondary }]}
            onPress={onClose}
          >
            <Feather name="x" size={20} color={theme.text} />
          </Pressable>
          <ThemedText style={[styles.title, { color: theme.text }]}>
            {t("voiceMode")}
          </ThemedText>
          <View style={styles.placeholder} />
        </View>

        <View style={styles.content}>
          {lastTranscript ? (
            <View style={[styles.transcriptCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <ThemedText style={[styles.transcriptLabel, { color: theme.textSecondary }]}>
                {t("lastTranscript")}
              </ThemedText>
              <ThemedText style={[styles.transcriptText, { color: theme.text }]} numberOfLines={3}>
                {lastTranscript}
              </ThemedText>
            </View>
          ) : null}

          <View style={styles.micContainer}>
            {state === "listening" ? (
              <Animated.View style={[styles.pulseRing, pulseAnimatedStyle, { borderColor: Colors.primary }]} />
            ) : null}

            <Pressable
              style={[
                styles.micButton,
                {
                  backgroundColor:
                    state === "listening"
                      ? Colors.primary
                      : state === "processing"
                      ? theme.surfaceSecondary
                      : state === "error" || state === "permission_denied"
                      ? Colors.overdueRed
                      : theme.surface,
                  borderColor: state === "listening" ? Colors.primary : theme.border,
                },
              ]}
              onPress={
                state === "listening"
                  ? handleStopListening
                  : state === "processing"
                  ? undefined
                  : handleStartListening
              }
              disabled={state === "processing"}
            >
              {state === "processing" ? (
                <ActivityIndicator size="large" color={theme.text} />
              ) : (
                <Feather
                  name={state === "listening" ? "mic" : "mic"}
                  size={48}
                  color={state === "listening" ? "#FFFFFF" : state === "error" || state === "permission_denied" ? "#FFFFFF" : theme.text}
                />
              )}
            </Pressable>
          </View>

          <ThemedText style={[styles.stateMessage, { color: state === "error" || state === "permission_denied" ? Colors.overdueRed : theme.textSecondary }]}>
            {getStateMessage()}
          </ThemedText>

          {state === "listening" ? (
            <ThemedText style={[styles.hint, { color: theme.textSubtle }]}>
              {t("tapToStop")}
            </ThemedText>
          ) : null}

          {state === "error" ? (
            <Pressable
              style={[styles.retryButton, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={handleRetry}
            >
              <Feather name="refresh-cw" size={16} color={theme.text} />
              <ThemedText style={[styles.retryText, { color: theme.text }]}>
                {t("tryAgain")}
              </ThemedText>
            </Pressable>
          ) : null}

          {state === "permission_denied" && !canAskAgain && Platform.OS !== "web" ? (
            <Pressable
              style={[styles.retryButton, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={handleOpenSettings}
            >
              <Feather name="settings" size={16} color={theme.text} />
              <ThemedText style={[styles.retryText, { color: theme.text }]}>
                {t("openSettings")}
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...Typography.h3,
  },
  placeholder: {
    width: 36,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
  },
  transcriptCard: {
    position: "absolute",
    top: Spacing.xl,
    left: Spacing.xl,
    right: Spacing.xl,
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  transcriptLabel: {
    ...Typography.small,
    marginBottom: Spacing.xs,
  },
  transcriptText: {
    ...Typography.body,
  },
  micContainer: {
    alignItems: "center",
    justifyContent: "center",
    width: 160,
    height: 160,
  },
  pulseRing: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 3,
  },
  micButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  stateMessage: {
    ...Typography.body,
    marginTop: Spacing.xl,
    textAlign: "center",
  },
  hint: {
    ...Typography.small,
    marginTop: Spacing.sm,
    textAlign: "center",
  },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginTop: Spacing.xl,
    gap: Spacing.sm,
  },
  retryText: {
    ...Typography.body,
  },
});
