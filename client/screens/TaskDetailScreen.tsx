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
        headerTitle: found.title.length > 20 
          ? found.title.substring(0, 20) + "..." 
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
          <ThemedText>Loading...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  const urgency = getUrgencyLevel(task);
  const isCompleted = task.status === "done";

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + Spacing["4xl"] },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <View style={styles.sectionHeader}>
            <Feather name="file-text" size={20} color={Colors.primary} />
            <ThemedText style={styles.sectionTitle}>Task</ThemedText>
          </View>
          <ThemedText style={styles.taskTitle}>{task.title}</ThemedText>
          {task.notes ? (
            <ThemedText style={[styles.taskNotes, { color: theme.textSecondary }]}>
              {task.notes}
            </ThemedText>
          ) : null}
        </View>

        <View style={[styles.section, { backgroundColor: theme.surface }]}>
          <View style={styles.sectionHeader}>
            <Feather name="calendar" size={20} color={Colors.primary} />
            <ThemedText style={styles.sectionTitle}>Due Date</ThemedText>
          </View>
          <ThemedText style={styles.dueDate}>
            {new Date(task.dueAt).toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </ThemedText>
          <ThemedText style={[styles.dueSource, { color: theme.textSecondary }]}>
            {getDueSourceLabel(task.dueSource)}
          </ThemedText>
          {!isCompleted && (
            <View
              style={[
                styles.urgencyBadge,
                {
                  backgroundColor:
                    urgency === "overdue"
                      ? Colors.overdueRed
                      : urgency === "dueSoon"
                      ? Colors.dueSoonOrange
                      : Colors.laterGrey,
                },
              ]}
            >
              <ThemedText style={styles.urgencyText}>
                {formatDueDate(task.dueAt)}
              </ThemedText>
            </View>
          )}
        </View>

        {task.snoozedUntil && new Date(task.snoozedUntil) > new Date() ? (
          <View style={[styles.section, { backgroundColor: theme.surface }]}>
            <View style={styles.sectionHeader}>
              <Feather name="clock" size={20} color={Colors.dueSoonOrange} />
              <ThemedText style={styles.sectionTitle}>Snoozed</ThemedText>
            </View>
            <ThemedText style={[styles.snoozedText, { color: theme.textSecondary }]}>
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
                  { opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={handleMarkDone}
              >
                <Feather name="check" size={20} color="#FFFFFF" />
                <ThemedText style={styles.actionButtonText}>Mark as Done</ThemedText>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.actionButton,
                  { backgroundColor: theme.surface, opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={() => setShowSnoozeModal(true)}
              >
                <Feather name="clock" size={20} color={Colors.primary} />
                <ThemedText style={[styles.actionButtonText, { color: Colors.primary }]}>
                  Snooze...
                </ThemedText>
              </Pressable>
            </>
          ) : (
            <View style={[styles.completedBadge, { backgroundColor: Colors.successGreen }]}>
              <Feather name="check-circle" size={20} color="#FFFFFF" />
              <ThemedText style={styles.completedText}>
                Completed on{" "}
                {task.completedAt
                  ? new Date(task.completedAt).toLocaleDateString()
                  : ""}
              </ThemedText>
            </View>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.deleteButton,
              { opacity: pressed ? 0.7 : 1 },
            ]}
            onPress={handleDelete}
          >
            <Feather name="trash-2" size={18} color={Colors.overdueRed} />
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
          <View style={[styles.modalContent, { backgroundColor: theme.backgroundRoot }]}>
            <ThemedText style={styles.modalTitle}>Snooze until...</ThemedText>
            {SNOOZE_OPTIONS.map((option) => (
              <Pressable
                key={option.label}
                style={({ pressed }) => [
                  styles.snoozeOption,
                  { backgroundColor: theme.surface, opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={() => handleSnooze(option.value)}
              >
                <ThemedText style={styles.snoozeOptionText}>{option.label}</ThemedText>
              </Pressable>
            ))}
            <Pressable
              style={[styles.cancelButton, { borderColor: theme.border }]}
              onPress={() => setShowSnoozeModal(false)}
            >
              <ThemedText style={{ color: theme.textSecondary }}>Cancel</ThemedText>
            </Pressable>
          </View>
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
  section: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.md,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.caption,
    fontWeight: "600",
    marginLeft: Spacing.sm,
    textTransform: "uppercase",
    opacity: 0.7,
  },
  taskTitle: {
    ...Typography.title,
    marginTop: Spacing.xs,
  },
  taskNotes: {
    ...Typography.body,
    marginTop: Spacing.sm,
  },
  dueDate: {
    ...Typography.body,
    fontWeight: "500",
    marginTop: Spacing.xs,
  },
  dueSource: {
    ...Typography.small,
    marginTop: Spacing.xs,
  },
  urgencyBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.xs,
    marginTop: Spacing.md,
  },
  urgencyText: {
    ...Typography.small,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  snoozedText: {
    ...Typography.body,
    marginTop: Spacing.xs,
  },
  actionsContainer: {
    marginTop: Spacing.lg,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: Spacing.buttonHeight,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  doneButton: {
    backgroundColor: Colors.primary,
  },
  actionButtonText: {
    ...Typography.button,
    color: "#FFFFFF",
    marginLeft: Spacing.sm,
  },
  completedBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: Spacing.buttonHeight,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  completedText: {
    ...Typography.button,
    color: "#FFFFFF",
    marginLeft: Spacing.sm,
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md,
    marginTop: Spacing.md,
  },
  deleteText: {
    ...Typography.caption,
    marginLeft: Spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
  },
  modalContent: {
    width: "100%",
    maxWidth: 320,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
  },
  modalTitle: {
    ...Typography.title,
    textAlign: "center",
    marginBottom: Spacing.lg,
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
    padding: Spacing.md,
    alignItems: "center",
    borderTopWidth: 1,
    marginTop: Spacing.sm,
  },
});
