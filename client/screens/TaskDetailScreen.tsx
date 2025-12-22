import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Platform,
  Modal,
} from "react-native";
import { useRoute, useNavigation, RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import * as storage from "@/lib/storage";
import { Task, getUrgencyLevel, formatDueDateLong, DueSource, LanguageCode } from "@/lib/types";
import { getTranslation } from "@/lib/translations";
import { getApiUrl } from "@/lib/query-client";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";

type RouteType = RouteProp<RootStackParamList, "TaskDetail">;

const SNOOZE_OPTIONS = [
  { label: "2 hours", value: 2 * 60 * 60 * 1000 },
  { label: "Tonight", value: getTimeUntil(20, 0) },
  { label: "Tomorrow morning", value: getTimeUntilTomorrow(9, 0) },
  { label: "This weekend", value: getTimeUntilWeekend() },
];

function getTimeUntil(hour: number, minute: number): number {
  const now = new Date();
  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1);
  return target.getTime() - now.getTime();
}

function getTimeUntilTomorrow(hour: number, minute: number): number {
  const now = new Date();
  const target = new Date(now);
  target.setDate(target.getDate() + 1);
  target.setHours(hour, minute, 0, 0);
  return target.getTime() - now.getTime();
}

function getTimeUntilWeekend(): number {
  const now = new Date();
  const target = new Date(now);
  const daysUntilSaturday = (6 - now.getDay() + 7) % 7 || 7;
  target.setDate(target.getDate() + daysUntilSaturday);
  target.setHours(10, 0, 0, 0);
  return target.getTime() - now.getTime();
}

function getDueSourceLabel(source: DueSource): string | null {
  switch (source) {
    case "explicit":
      return null;
    case "inferred":
      return "Estimated deadline";
    case "default":
      return "Auto-assigned deadline";
  }
}

function getUrgencyColor(urgency: string): string {
  switch (urgency) {
    case "overdue":
      return Colors.overdueRed;
    case "dueSoon":
      return Colors.dueSoonOrange;
    case "later":
      return Colors.laterGrey;
    case "done":
      return Colors.successGreen;
    default:
      return Colors.laterGrey;
  }
}

export default function TaskDetailScreen() {
  const route = useRoute<RouteType>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  
  const [task, setTask] = useState<Task | null>(null);
  const [showSnoozeModal, setShowSnoozeModal] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>("auto");

  const t = useCallback((key: Parameters<typeof getTranslation>[1]) => {
    return getTranslation(language, key);
  }, [language]);

  useEffect(() => {
    loadTask();
    loadLanguage();
  }, [route.params.taskId]);

  async function loadLanguage() {
    const settings = await storage.getSettings();
    setLanguage(settings.language);
  }

  async function loadTask() {
    const tasks = await storage.getTasks();
    const found = tasks.find((t) => t.id === route.params.taskId);
    setTask(found || null);
    
    if (found) {
      navigation.setOptions({
        headerTitle: found.title.length > 25 
          ? found.title.substring(0, 25) + "..." 
          : found.title,
      });
    }
  }

  async function incrementDoneCount() {
    try {
      const deviceId = await storage.getDeviceId();
      await fetch(new URL(`/api/stats/${deviceId}/increment-done`, getApiUrl()).toString(), {
        method: "POST",
      });
    } catch (error) {
      console.error("Error incrementing done count:", error);
    }
  }

  async function handleMarkDone() {
    if (!task) return;

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const wasAlreadyDone = task.status === "done";

    await storage.updateTask(task.id, {
      status: "done",
      completedAt: new Date().toISOString(),
      nextReminderAt: null,
    });
    
    if (!wasAlreadyDone) {
      await incrementDoneCount();
    }
    
    navigation.goBack();
  }

  async function handleSnooze(durationMs: number) {
    if (!task) return;

    const snoozedUntil = new Date(Date.now() + durationMs).toISOString();
    
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    await storage.updateTask(task.id, { snoozedUntil });
    setShowSnoozeModal(false);
    navigation.goBack();
  }

  async function handleMoveDue(days: number) {
    if (!task) return;

    const currentDue = new Date(task.dueAt);
    currentDue.setDate(currentDue.getDate() + days);
    
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    await storage.updateTask(task.id, { 
      dueAt: currentDue.toISOString(),
      dueSource: "explicit",
    });
    
    await loadTask();
  }

  async function handlePickDate(daysFromNow: number) {
    if (!task) return;

    const newDate = new Date();
    newDate.setDate(newDate.getDate() + daysFromNow);
    newDate.setHours(12, 0, 0, 0);
    
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    await storage.updateTask(task.id, { 
      dueAt: newDate.toISOString(),
      dueSource: "explicit",
    });
    
    setShowDatePicker(false);
    await loadTask();
  }

  async function handleDelete() {
    if (!task) return;

    Alert.alert(
      "Delete Task",
      "Are you sure you want to delete this task?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await storage.deleteTask(task.id);
            navigation.goBack();
          },
        },
      ]
    );
  }

  if (!task) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ThemedText style={{ color: theme.textSecondary }}>Loading...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  const urgency = getUrgencyLevel(task);
  const urgencyColor = getUrgencyColor(urgency);
  const isCompleted = task.status === "done";
  const dueSourceLabel = getDueSourceLabel(task.dueSource);

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing["3xl"] },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroSection, { borderBottomColor: theme.border }]}>
          <View style={[styles.urgencyIndicator, { backgroundColor: urgencyColor }]} />
          <ThemedText style={[styles.heroTitle, { color: theme.textInk }]}>
            {task.title}
          </ThemedText>
          {!isCompleted && (
            <View style={styles.dueBadgeContainer}>
              <View style={[styles.heroBadge, { backgroundColor: `${urgencyColor}20` }]}>
                <ThemedText style={[styles.heroBadgeText, { color: urgencyColor }]}>
                  {formatDueDateLong(task.dueAt)}
                </ThemedText>
              </View>
              {dueSourceLabel ? (
                <View style={[styles.estimatedBadge, { backgroundColor: `${Colors.dueSoonOrange}20` }]}>
                  <ThemedText style={[styles.estimatedText, { color: Colors.dueSoonOrange }]}>
                    {dueSourceLabel}
                  </ThemedText>
                </View>
              ) : null}
            </View>
          )}
          {isCompleted && (
            <View style={[styles.heroBadge, { backgroundColor: `${Colors.successGreen}20` }]}>
              <Feather name="check-circle" size={14} color={Colors.successGreen} style={{ marginRight: 6 }} />
              <ThemedText style={[styles.heroBadgeText, { color: Colors.successGreen }]}>
                Completed {task.completedAt ? new Date(task.completedAt).toLocaleDateString() : ""}
              </ThemedText>
            </View>
          )}
        </View>

        {!isCompleted ? (
          <View style={[styles.section, { backgroundColor: theme.surfaceSecondary, borderColor: theme.border }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.iconBubble, { backgroundColor: `${Colors.primary}15` }]}>
                <Feather name="calendar" size={18} color={Colors.primary} />
              </View>
              <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>
                Adjust Deadline
              </ThemedText>
            </View>
            <View style={styles.quickActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.quickAction,
                  { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
                ]}
                onPress={() => handleMoveDue(-2)}
              >
                <Feather name="arrow-left" size={16} color={Colors.primary} />
                <ThemedText style={[styles.quickActionText, { color: theme.text }]}>
                  2 days earlier
                </ThemedText>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.quickAction,
                  { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
                ]}
                onPress={() => handleMoveDue(2)}
              >
                <ThemedText style={[styles.quickActionText, { color: theme.text }]}>
                  2 days later
                </ThemedText>
                <Feather name="arrow-right" size={16} color={Colors.primary} />
              </Pressable>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.pickDateButton,
                { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
              ]}
              onPress={() => setShowDatePicker(true)}
            >
              <Feather name="calendar" size={16} color={Colors.primary} />
              <ThemedText style={[styles.pickDateText, { color: Colors.primary }]}>
                Pick a date
              </ThemedText>
            </Pressable>
          </View>
        ) : null}

        {task.notes ? (
          <View style={[styles.section, { backgroundColor: theme.surfaceSecondary, borderColor: theme.border }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.iconBubble, { backgroundColor: `${Colors.primary}15` }]}>
                <Feather name="file-text" size={18} color={Colors.primary} />
              </View>
              <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>Notes</ThemedText>
            </View>
            <View style={[styles.notesContainer, { backgroundColor: theme.surface, borderColor: theme.borderSubtle }]}>
              <ThemedText style={[styles.notesText, { color: theme.text }]}>
                {task.notes}
              </ThemedText>
            </View>
          </View>
        ) : null}

        {task.snoozedUntil && new Date(task.snoozedUntil) > new Date() ? (
          <View style={[styles.section, { backgroundColor: theme.surfaceSecondary, borderColor: theme.border }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.iconBubble, { backgroundColor: `${Colors.dueSoonOrange}15` }]}>
                <Feather name="clock" size={18} color={Colors.dueSoonOrange} />
              </View>
              <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>Snoozed</ThemedText>
            </View>
            <ThemedText style={[styles.snoozedText, { color: theme.text }]}>
              Until {new Date(task.snoozedUntil).toLocaleString()}
            </ThemedText>
          </View>
        ) : null}

        <View style={styles.actionsContainer}>
          {!isCompleted ? (
            <>
              <Pressable
                style={({ pressed }) => [
                  styles.actionButton,
                  styles.doneButton,
                  { opacity: pressed ? 0.8 : 1 },
                ]}
                onPress={handleMarkDone}
              >
                <Feather name="check" size={20} color="#FFFFFF" />
                <ThemedText style={styles.actionButtonText}>Mark as Done</ThemedText>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.actionButton,
                  styles.secondaryButton,
                  { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
                ]}
                onPress={() => setShowSnoozeModal(true)}
              >
                <Feather name="clock" size={20} color={Colors.primary} />
                <ThemedText style={[styles.actionButtonText, { color: Colors.primary }]}>
                  Snooze...
                </ThemedText>
              </Pressable>
            </>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.deleteButton,
              { opacity: pressed ? 0.7 : 1 },
            ]}
            onPress={handleDelete}
          >
            <Feather name="trash-2" size={16} color={Colors.overdueRed} />
            <ThemedText style={[styles.deleteText, { color: Colors.overdueRed }]}>
              Delete Task
            </ThemedText>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={showSnoozeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSnoozeModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowSnoozeModal(false)}
        >
          <Pressable 
            style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ThemedText style={[styles.modalTitle, { color: theme.textInk }]}>Snooze until...</ThemedText>
            {SNOOZE_OPTIONS.map((option) => (
              <Pressable
                key={option.label}
                style={({ pressed }) => [
                  styles.snoozeOption,
                  { backgroundColor: theme.surfaceSecondary, opacity: pressed ? 0.8 : 1 },
                ]}
                onPress={() => handleSnooze(option.value)}
              >
                <ThemedText style={[styles.snoozeOptionText, { color: theme.text }]}>{option.label}</ThemedText>
              </Pressable>
            ))}
            <Pressable
              style={[styles.cancelButton, { borderColor: theme.border }]}
              onPress={() => setShowSnoozeModal(false)}
            >
              <ThemedText style={{ color: theme.textSecondary }}>Cancel</ThemedText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showDatePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowDatePicker(false)}
        >
          <Pressable 
            style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ThemedText style={[styles.modalTitle, { color: theme.textInk }]}>Pick a deadline</ThemedText>
            {[
              { label: "Today", value: 0 },
              { label: "Tomorrow", value: 1 },
              { label: "In 3 days", value: 3 },
              { label: "In 1 week", value: 7 },
              { label: "In 2 weeks", value: 14 },
              { label: "In 1 month", value: 30 },
            ].map((option) => (
              <Pressable
                key={option.label}
                style={({ pressed }) => [
                  styles.snoozeOption,
                  { backgroundColor: theme.surfaceSecondary, opacity: pressed ? 0.8 : 1 },
                ]}
                onPress={() => handlePickDate(option.value)}
              >
                <ThemedText style={[styles.snoozeOptionText, { color: theme.text }]}>{option.label}</ThemedText>
              </Pressable>
            ))}
            <Pressable
              style={[styles.cancelButton, { borderColor: theme.border }]}
              onPress={() => setShowDatePicker(false)}
            >
              <ThemedText style={{ color: theme.textSecondary }}>Cancel</ThemedText>
            </Pressable>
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
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: Spacing.lg,
  },
  heroSection: {
    paddingBottom: Spacing.xl,
    marginBottom: Spacing.lg,
    borderBottomWidth: 1,
  },
  urgencyIndicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
    position: "absolute",
    left: -Spacing.lg,
    top: 0,
  },
  heroTitle: {
    ...Typography.h2,
    marginBottom: Spacing.md,
  },
  dueBadgeContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  heroBadge: {
    flexDirection: "row",
    alignSelf: "flex-start",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  heroBadgeText: {
    ...Typography.uiLabel,
    fontWeight: "600",
  },
  estimatedBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    alignSelf: "flex-start",
  },
  estimatedText: {
    ...Typography.small,
    fontWeight: "600",
  },
  section: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  iconBubble: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  sectionTitle: {
    ...Typography.uiLabel,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  quickActions: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  quickAction: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    gap: Spacing.xs,
  },
  quickActionText: {
    ...Typography.caption,
    fontWeight: "500",
  },
  pickDateButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  pickDateText: {
    ...Typography.caption,
    fontWeight: "600",
  },
  notesContainer: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  notesText: {
    ...Typography.body,
  },
  snoozedText: {
    ...Typography.body,
  },
  actionsContainer: {
    marginTop: Spacing.xl,
    gap: Spacing.sm,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: Spacing.buttonHeight,
    borderRadius: BorderRadius.sm,
    gap: Spacing.sm,
  },
  doneButton: {
    backgroundColor: Colors.primary,
  },
  secondaryButton: {
    borderWidth: 1,
  },
  actionButtonText: {
    ...Typography.button,
    color: "#FFFFFF",
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.lg,
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  deleteText: {
    ...Typography.caption,
    fontWeight: "500",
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
    maxWidth: 320,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
  },
  modalTitle: {
    ...Typography.h3,
    textAlign: "center",
    marginBottom: Spacing.xl,
  },
  snoozeOption: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
    alignItems: "center",
  },
  snoozeOptionText: {
    ...Typography.body,
    fontWeight: "500",
  },
  cancelButton: {
    padding: Spacing.lg,
    alignItems: "center",
    borderTopWidth: 1,
    marginTop: Spacing.sm,
  },
});
