import React, { useState, useEffect } from "react";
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
import { Task, getUrgencyLevel, formatDueDate } from "@/lib/types";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";

type RouteType = RouteProp<RootStackParamList, "TaskDetail">;

const SNOOZE_OPTIONS = [
  { label: "1 hour", value: 1 * 60 * 60 * 1000 },
  { label: "4 hours", value: 4 * 60 * 60 * 1000 },
  { label: "Tomorrow", value: 24 * 60 * 60 * 1000 },
  { label: "Next week", value: 7 * 24 * 60 * 60 * 1000 },
];

function getDueSourceLabel(source: string): string {
  switch (source) {
    case "explicit":
      return "You set this deadline";
    case "inferred":
      return "Inferred from your input";
    case "default":
      return "Auto-assigned (7 days)";
    default:
      return "";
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
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  
  const [task, setTask] = useState<Task | null>(null);
  const [showSnoozeModal, setShowSnoozeModal] = useState(false);

  useEffect(() => {
    loadTask();
  }, [route.params.taskId]);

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

  async function handleMarkDone() {
    if (!task) return;

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    await storage.updateTask(task.id, {
      status: "done",
      completedAt: new Date().toISOString(),
    });
    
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
            <View style={[styles.heroBadge, { backgroundColor: `${urgencyColor}20` }]}>
              <ThemedText style={[styles.heroBadgeText, { color: urgencyColor }]}>
                {formatDueDate(task.dueAt)}
              </ThemedText>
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

        <View style={[styles.section, { backgroundColor: theme.surfaceSecondary, borderColor: theme.border }]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.iconBubble, { backgroundColor: `${Colors.primary}15` }]}>
              <Feather name="calendar" size={18} color={Colors.primary} />
            </View>
            <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>Deadline</ThemedText>
          </View>
          <ThemedText style={[styles.dueDate, { color: theme.textInk }]}>
            {new Date(task.dueAt).toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </ThemedText>
          <ThemedText style={[styles.dueSource, { color: theme.textSubtle }]}>
            {getDueSourceLabel(task.dueSource)}
          </ThemedText>
        </View>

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
  notesContainer: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  notesText: {
    ...Typography.body,
  },
  dueDate: {
    ...Typography.bodyL,
    fontWeight: "500",
  },
  dueSource: {
    ...Typography.caption,
    marginTop: Spacing.xs,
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
