import React, { useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Platform,
  Modal,
  TextInput,
} from "react-native";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import * as storage from "@/lib/storage";
import type { UserSettings, LanguageCode } from "@/lib/types";
import { SUPPORTED_LANGUAGES, DEFAULT_SETTINGS } from "@/lib/types";

const CHECK_IN_TIMES = [
  { label: "8:00 AM", value: "08:00" },
  { label: "9:00 AM", value: "09:00" },
  { label: "12:00 PM", value: "12:00" },
  { label: "6:00 PM", value: "18:00" },
  { label: "8:00 PM", value: "20:00" },
  { label: "8:30 PM", value: "20:30" },
  { label: "9:00 PM", value: "21:00" },
];

function formatTime(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
}

function getLanguageLabel(code: LanguageCode): string {
  const lang = SUPPORTED_LANGUAGES.find((l) => l.code === code);
  if (!lang) return "English";
  if (code === "auto") return "Auto (recommended)";
  return `${lang.nativeName} (${lang.name})`;
}

export default function SettingsScreen() {
  const { theme, isDark } = useTheme();
  const tabBarHeight = useBottomTabBarHeight();
  
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    const stored = await storage.getSettings();
    setSettings(stored);
  }

  async function handleTimeSelect(time: string) {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    
    const newSettings = { ...settings, checkInTime: time };
    setSettings(newSettings);
    await storage.saveSettings(newSettings);
    setShowTimePicker(false);
  }

  async function handleLanguageSelect(code: LanguageCode) {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    
    const newSettings = { 
      ...settings, 
      language: code,
      detectedLanguage: code === "auto" ? null : code,
    };
    setSettings(newSettings);
    await storage.saveSettings(newSettings);
    setShowLanguagePicker(false);
  }

  async function handleDeleteConfirm() {
    if (deleteConfirmText !== "DELETE") {
      Alert.alert("Error", "Please type DELETE to confirm");
      return;
    }
    
    await storage.clearTasksAndMessages();
    
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    
    setShowDeleteModal(false);
    setDeleteConfirmText("");
    Alert.alert("Done", "All tasks have been deleted.");
  }

  function handleTestNotification() {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    Alert.alert(
      "Test Notification",
      "Notifications will be available when push notifications are enabled. For now, this is a preview of how alerts work."
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { 
            paddingTop: Spacing.lg,
            paddingBottom: tabBarHeight + Spacing.xl,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionContainer}>
          <ThemedText style={[styles.sectionHeader, { color: theme.textSecondary }]}>
            Language
          </ThemedText>
          <View style={[styles.section, { backgroundColor: isDark ? theme.surfaceSecondary : theme.surface, borderColor: theme.border }]}>
            <Pressable
              style={({ pressed }) => [styles.settingRow, { opacity: pressed ? 0.8 : 1 }]}
              onPress={() => setShowLanguagePicker(true)}
            >
              <View style={styles.settingInfo}>
                <View style={[styles.iconBubble, { backgroundColor: `${Colors.primary}15` }]}>
                  <Feather name="globe" size={18} color={Colors.primary} />
                </View>
                <View>
                  <ThemedText style={[styles.settingLabel, { color: theme.textInk }]}>App Language</ThemedText>
                  <ThemedText style={[styles.settingValue, { color: theme.textSecondary }]}>
                    {getLanguageLabel(settings.language)}
                  </ThemedText>
                </View>
              </View>
              <Feather name="chevron-right" size={20} color={theme.textSubtle} />
            </Pressable>
          </View>
        </View>

        <View style={styles.sectionContainer}>
          <ThemedText style={[styles.sectionHeader, { color: theme.textSecondary }]}>
            Reminders
          </ThemedText>
          <View style={[styles.section, { backgroundColor: isDark ? theme.surfaceSecondary : theme.surface, borderColor: theme.border }]}>
            <Pressable
              style={({ pressed }) => [styles.settingRow, { opacity: pressed ? 0.8 : 1 }]}
              onPress={() => setShowTimePicker(!showTimePicker)}
            >
              <View style={styles.settingInfo}>
                <View style={[styles.iconBubble, { backgroundColor: `${Colors.primary}15` }]}>
                  <Feather name="clock" size={18} color={Colors.primary} />
                </View>
                <View>
                  <ThemedText style={[styles.settingLabel, { color: theme.textInk }]}>Daily Check-in Time</ThemedText>
                  <ThemedText style={[styles.settingValue, { color: theme.textSecondary }]}>
                    {formatTime(settings.checkInTime)}
                  </ThemedText>
                </View>
              </View>
              <Feather
                name={showTimePicker ? "chevron-up" : "chevron-down"}
                size={20}
                color={theme.textSubtle}
              />
            </Pressable>

            {showTimePicker ? (
              <View style={[styles.pickerContainer, { borderTopColor: theme.border }]}>
                {CHECK_IN_TIMES.map((time) => (
                  <Pressable
                    key={time.value}
                    style={({ pressed }) => [
                      styles.pickerOption,
                      {
                        backgroundColor:
                          settings.checkInTime === time.value
                            ? Colors.primary
                            : isDark ? theme.backgroundSecondary : theme.backgroundSecondary,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                    onPress={() => handleTimeSelect(time.value)}
                  >
                    <ThemedText
                      style={[
                        styles.pickerOptionText,
                        {
                          color:
                            settings.checkInTime === time.value
                              ? "#FFFFFF"
                              : theme.text,
                        },
                      ]}
                    >
                      {time.label}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          <View style={[styles.section, { backgroundColor: isDark ? theme.surfaceSecondary : theme.surface, borderColor: theme.border, marginTop: Spacing.sm }]}>
            <Pressable
              style={({ pressed }) => [styles.settingRow, { opacity: pressed ? 0.8 : 1 }]}
              onPress={handleTestNotification}
            >
              <View style={styles.settingInfo}>
                <View style={[styles.iconBubble, { backgroundColor: `${Colors.violet}15` }]}>
                  <Feather name="bell" size={18} color={Colors.violet} />
                </View>
                <ThemedText style={[styles.settingLabel, { color: theme.textInk }]}>
                  Send Test Notification
                </ThemedText>
              </View>
              <Feather name="chevron-right" size={20} color={theme.textSubtle} />
            </Pressable>
          </View>
        </View>

        <View style={styles.sectionContainer}>
          <ThemedText style={[styles.sectionHeader, { color: theme.textSecondary }]}>
            About
          </ThemedText>
          <View style={[styles.section, { backgroundColor: isDark ? theme.surfaceSecondary : theme.surface, borderColor: theme.border }]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={[styles.iconBubble, { backgroundColor: `${Colors.laterGrey}15` }]}>
                  <Feather name="info" size={18} color={Colors.laterGrey} />
                </View>
                <View>
                  <ThemedText style={[styles.settingLabel, { color: theme.textInk }]}>Version</ThemedText>
                  <ThemedText style={[styles.settingValue, { color: theme.textSecondary }]}>
                    1.0.0
                  </ThemedText>
                </View>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.sectionContainer}>
          <ThemedText style={[styles.sectionHeader, { color: theme.textSecondary }]}>
            Data
          </ThemedText>
          <View style={[styles.section, { backgroundColor: isDark ? theme.surfaceSecondary : theme.surface, borderColor: theme.border }]}>
            <Pressable
              style={({ pressed }) => [
                styles.settingRow,
                { opacity: pressed ? 0.8 : 1 },
              ]}
              onPress={() => setShowDeleteModal(true)}
            >
              <View style={styles.settingInfo}>
                <View style={[styles.iconBubble, { backgroundColor: `${Colors.overdueRed}15` }]}>
                  <Feather name="trash-2" size={18} color={Colors.overdueRed} />
                </View>
                <ThemedText style={[styles.settingLabel, { color: Colors.overdueRed }]}>
                  Delete all tasks
                </ThemedText>
              </View>
            </Pressable>
          </View>
        </View>

        <View style={styles.footer}>
          <ThemedText style={[styles.footerText, { color: theme.textSecondary }]}>
            Superdeadline
          </ThemedText>
          <ThemedText style={[styles.footerTagline, { color: theme.textSubtle }]}>
            Turn to-do chaos into done.
          </ThemedText>
        </View>
      </ScrollView>

      <Modal
        visible={showLanguagePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLanguagePicker(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowLanguagePicker(false)}
        >
          <Pressable 
            style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ThemedText style={[styles.modalTitle, { color: theme.textInk }]}>
              Select Language
            </ThemedText>
            <ScrollView style={styles.languageList} showsVerticalScrollIndicator={false}>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <Pressable
                  key={lang.code}
                  style={({ pressed }) => [
                    styles.languageOption,
                    {
                      backgroundColor: settings.language === lang.code
                        ? Colors.primary
                        : theme.surfaceSecondary,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                  onPress={() => handleLanguageSelect(lang.code)}
                >
                  <ThemedText
                    style={[
                      styles.languageText,
                      { color: settings.language === lang.code ? "#FFFFFF" : theme.text },
                    ]}
                  >
                    {lang.code === "auto" ? "Auto (recommended)" : lang.nativeName}
                  </ThemedText>
                  {lang.code !== "auto" ? (
                    <ThemedText
                      style={[
                        styles.languageSubtext,
                        { color: settings.language === lang.code ? "rgba(255,255,255,0.7)" : theme.textSecondary },
                      ]}
                    >
                      {lang.name}
                    </ThemedText>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
            <Pressable
              style={[styles.cancelButton, { borderColor: theme.border }]}
              onPress={() => setShowLanguagePicker(false)}
            >
              <ThemedText style={{ color: theme.textSecondary }}>Cancel</ThemedText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowDeleteModal(false)}
        >
          <Pressable 
            style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.deleteWarningIcon, { backgroundColor: `${Colors.overdueRed}15` }]}>
              <Feather name="alert-triangle" size={32} color={Colors.overdueRed} />
            </View>
            <ThemedText style={[styles.modalTitle, { color: theme.textInk }]}>
              Delete all tasks?
            </ThemedText>
            <ThemedText style={[styles.deleteWarningText, { color: theme.textSecondary }]}>
              This will permanently delete all your tasks and chat history. This action cannot be undone.
            </ThemedText>
            <ThemedText style={[styles.deleteInstructions, { color: theme.text }]}>
              Type DELETE to confirm:
            </ThemedText>
            <TextInput
              style={[
                styles.deleteInput,
                { 
                  backgroundColor: theme.inputBackground, 
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              placeholder="DELETE"
              placeholderTextColor={theme.textSubtle}
              autoCapitalize="characters"
            />
            <View style={styles.deleteButtons}>
              <Pressable
                style={[styles.deleteCancel, { borderColor: theme.border }]}
                onPress={() => {
                  setShowDeleteModal(false);
                  setDeleteConfirmText("");
                }}
              >
                <ThemedText style={{ color: theme.text }}>Cancel</ThemedText>
              </Pressable>
              <Pressable
                style={[
                  styles.deleteConfirm,
                  { 
                    backgroundColor: deleteConfirmText === "DELETE" ? Colors.overdueRed : theme.surfaceSecondary,
                    opacity: deleteConfirmText === "DELETE" ? 1 : 0.5,
                  },
                ]}
                onPress={handleDeleteConfirm}
                disabled={deleteConfirmText !== "DELETE"}
              >
                <ThemedText style={{ color: deleteConfirmText === "DELETE" ? "#FFFFFF" : theme.textSecondary }}>
                  Delete
                </ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
  },
  sectionContainer: {
    marginBottom: Spacing.xl,
  },
  sectionHeader: {
    ...Typography.small,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
    marginLeft: Spacing.sm,
  },
  section: {
    borderRadius: BorderRadius.md,
    overflow: "hidden",
    borderWidth: 1,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: Spacing.lg,
  },
  settingInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconBubble: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  settingLabel: {
    ...Typography.body,
    fontWeight: "500",
  },
  settingValue: {
    ...Typography.caption,
    marginTop: 2,
  },
  pickerContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: Spacing.md,
    gap: Spacing.sm,
    borderTopWidth: 1,
  },
  pickerOption: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  pickerOptionText: {
    ...Typography.uiLabel,
  },
  footer: {
    alignItems: "center",
    marginTop: Spacing["2xl"],
    paddingVertical: Spacing.xl,
  },
  footerText: {
    ...Typography.body,
    fontWeight: "600",
  },
  footerTagline: {
    ...Typography.caption,
    marginTop: Spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
  },
  modalContent: {
    width: "100%",
    maxWidth: 340,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
  },
  modalTitle: {
    ...Typography.h3,
    textAlign: "center",
    marginBottom: Spacing.lg,
  },
  languageList: {
    maxHeight: 400,
  },
  languageOption: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  languageText: {
    ...Typography.body,
    fontWeight: "500",
  },
  languageSubtext: {
    ...Typography.caption,
    marginTop: 2,
  },
  cancelButton: {
    padding: Spacing.lg,
    alignItems: "center",
    borderTopWidth: 1,
    marginTop: Spacing.sm,
  },
  deleteWarningIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: Spacing.lg,
  },
  deleteWarningText: {
    ...Typography.body,
    textAlign: "center",
    marginBottom: Spacing.lg,
  },
  deleteInstructions: {
    ...Typography.caption,
    marginBottom: Spacing.sm,
  },
  deleteInput: {
    height: Spacing.inputHeight,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    ...Typography.body,
    marginBottom: Spacing.lg,
    textAlign: "center",
  },
  deleteButtons: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  deleteCancel: {
    flex: 1,
    height: Spacing.buttonHeight,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteConfirm: {
    flex: 1,
    height: Spacing.buttonHeight,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
});
