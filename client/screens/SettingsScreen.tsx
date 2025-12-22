import React, { useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Platform,
} from "react-native";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import * as storage from "@/lib/storage";
import type { UserSettings } from "@/lib/types";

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

export default function SettingsScreen() {
  const { theme } = useTheme();
  const tabBarHeight = useBottomTabBarHeight();
  
  const [settings, setSettings] = useState<UserSettings>({ checkInTime: "20:30" });
  const [showTimePicker, setShowTimePicker] = useState(false);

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

  async function handleClearData() {
    Alert.alert(
      "Clear All Data",
      "This will delete all your tasks and messages. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: async () => {
            await storage.clearAllData();
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            }
            Alert.alert("Done", "All data has been cleared.");
          },
        },
      ]
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarHeight + Spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionContainer}>
          <ThemedText style={[styles.sectionHeader, { color: theme.textSecondary }]}>
            Reminders
          </ThemedText>
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Pressable
              style={styles.settingRow}
              onPress={() => setShowTimePicker(!showTimePicker)}
            >
              <View style={styles.settingInfo}>
                <View style={styles.iconContainer}>
                  <Feather name="clock" size={20} color={Colors.primary} />
                </View>
                <View>
                  <ThemedText style={styles.settingLabel}>Daily Check-in Time</ThemedText>
                  <ThemedText style={[styles.settingValue, { color: theme.textSecondary }]}>
                    {formatTime(settings.checkInTime)}
                  </ThemedText>
                </View>
              </View>
              <Feather
                name={showTimePicker ? "chevron-up" : "chevron-down"}
                size={20}
                color={theme.textSecondary}
              />
            </Pressable>

            {showTimePicker && (
              <View style={styles.timePickerContainer}>
                {CHECK_IN_TIMES.map((time) => (
                  <Pressable
                    key={time.value}
                    style={({ pressed }) => [
                      styles.timeOption,
                      {
                        backgroundColor:
                          settings.checkInTime === time.value
                            ? Colors.primary
                            : theme.backgroundSecondary,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                    onPress={() => handleTimeSelect(time.value)}
                  >
                    <ThemedText
                      style={[
                        styles.timeOptionText,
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
            )}
          </View>
        </View>

        <View style={styles.sectionContainer}>
          <ThemedText style={[styles.sectionHeader, { color: theme.textSecondary }]}>
            About
          </ThemedText>
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <View style={styles.iconContainer}>
                  <Feather name="info" size={20} color={Colors.primary} />
                </View>
                <View>
                  <ThemedText style={styles.settingLabel}>Version</ThemedText>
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
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <Pressable
              style={({ pressed }) => [
                styles.settingRow,
                { opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={handleClearData}
            >
              <View style={styles.settingInfo}>
                <View style={styles.iconContainer}>
                  <Feather name="trash-2" size={20} color={Colors.overdueRed} />
                </View>
                <ThemedText style={[styles.settingLabel, { color: Colors.overdueRed }]}>
                  Clear All Data
                </ThemedText>
              </View>
            </Pressable>
          </View>
        </View>

        <View style={styles.footer}>
          <ThemedText style={[styles.footerText, { color: theme.textSecondary }]}>
            Superdeadline
          </ThemedText>
          <ThemedText style={[styles.footerTagline, { color: theme.textSecondary }]}>
            Turn to-do chaos into done.
          </ThemedText>
        </View>
      </ScrollView>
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
    ...Typography.caption,
    fontWeight: "600",
    textTransform: "uppercase",
    marginBottom: Spacing.sm,
    marginLeft: Spacing.sm,
  },
  section: {
    borderRadius: BorderRadius.sm,
    overflow: "hidden",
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
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 8,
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
  timePickerContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  timeOption: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  timeOptionText: {
    ...Typography.caption,
    fontWeight: "500",
  },
  footer: {
    alignItems: "center",
    marginTop: Spacing["3xl"],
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
});
