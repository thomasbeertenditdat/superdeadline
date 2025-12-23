import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  StyleSheet,
  SectionList,
  Pressable,
  RefreshControl,
  Modal,
  Platform,
} from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { SwipeableTaskCard } from "@/components/SwipeableTaskCard";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import * as storage from "@/lib/storage";
import {
  Task,
  UrgencyLevel,
  getUrgencyLevel,
  groupTasksByUrgency,
  LanguageCode,
  DEFAULT_SETTINGS,
} from "@/lib/types";
import { getTranslation, getEffectiveLanguageCode } from "@/lib/translations";
import { getApiUrl } from "@/lib/query-client";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";

type FilterOption = "active" | "done";

function getSnoozeOptions(t: (key: Parameters<typeof getTranslation>[1]) => string) {
  return [
    { label: t("twoHours"), value: 2 * 60 * 60 * 1000 },
    { label: t("tonight"), value: getTimeUntil(20, 0) },
    { label: t("tomorrowMorning"), value: getTimeUntilTomorrow(9, 0) },
    { label: t("thisWeekend"), value: getTimeUntilWeekend() },
  ];
}

function getTimeUntil(hour: number, minute: number): number {
  const now = new Date();
  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  if (target <= now) {
    target.setDate(target.getDate() + 1);
  }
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

function getUrgencyTitle(urgency: UrgencyLevel, t: (key: Parameters<typeof getTranslation>[1]) => string): string {
  switch (urgency) {
    case "overdue":
      return t("overdue");
    case "dueSoon":
      return t("dueSoon");
    case "later":
      return t("later");
    case "done":
      return t("completed");
  }
}

function getUrgencyColor(urgency: UrgencyLevel): string {
  switch (urgency) {
    case "overdue":
      return Colors.overdueRed;
    case "dueSoon":
      return Colors.dueSoonOrange;
    case "later":
      return Colors.laterGrey;
    case "done":
      return Colors.successGreen;
  }
}

interface Section {
  title: string;
  urgency: UrgencyLevel;
  data: Task[];
}

export default function WorkScreen() {
  const { theme, isDark } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tabBarHeight = useBottomTabBarHeight();
  
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<FilterOption>("active");
  const [refreshing, setRefreshing] = useState(false);
  const [snoozeModalVisible, setSnoozeModalVisible] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [language, setLanguage] = useState<LanguageCode>("auto");
  const [detectedLanguage, setDetectedLanguage] = useState<LanguageCode | null>(null);

  const effectiveLanguage = getEffectiveLanguageCode(language, detectedLanguage);
  const t = useCallback((key: Parameters<typeof getTranslation>[1]) => {
    return getTranslation(effectiveLanguage, key);
  }, [effectiveLanguage]);

  useFocusEffect(
    useCallback(() => {
      loadTasks();
      loadLanguage();
    }, [])
  );

  async function loadLanguage() {
    const settings = await storage.getSettings();
    setLanguage(settings.language);
    setDetectedLanguage(settings.detectedLanguage);
  }

  async function loadTasks() {
    const stored = await storage.getTasks();
    setTasks(stored);
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadTasks();
    setRefreshing(false);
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

  async function handleMarkDone(taskId: string) {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    
    const task = tasks.find(t => t.id === taskId);
    const wasAlreadyDone = task?.status === "done";
    
    await storage.updateTask(taskId, {
      status: "done",
      completedAt: new Date().toISOString(),
      nextReminderAt: null,
    });
    
    if (!wasAlreadyDone) {
      await incrementDoneCount();
    }
    
    await loadTasks();
  }

  function handleOpenSnooze(taskId: string) {
    setSelectedTaskId(taskId);
    setSnoozeModalVisible(true);
  }

  async function handleSnooze(durationMs: number) {
    if (!selectedTaskId) return;
    
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    
    const snoozedUntil = new Date(Date.now() + durationMs).toISOString();
    await storage.updateTask(selectedTaskId, { snoozedUntil });
    
    setSnoozeModalVisible(false);
    setSelectedTaskId(null);
    await loadTasks();
  }

  function getSections(): Section[] {
    const activeTasks = tasks.filter((task) => task.status === "active");
    const doneTasks = tasks.filter((task) => task.status === "done");
    
    if (filter === "done") {
      return doneTasks.length > 0 
        ? [{ title: t("done"), urgency: "done" as UrgencyLevel, data: doneTasks }]
        : [];
    }
    
    const grouped = groupTasksByUrgency(activeTasks);
    const sections: Section[] = [];
    
    if (grouped.overdue.length > 0) {
      sections.push({ title: t("overdue"), urgency: "overdue", data: grouped.overdue });
    }
    if (grouped.dueSoon.length > 0) {
      sections.push({ title: t("dueSoon"), urgency: "dueSoon", data: grouped.dueSoon });
    }
    if (grouped.later.length > 0) {
      sections.push({ title: t("later"), urgency: "later", data: grouped.later });
    }
    
    return sections;
  }

  function renderSectionHeader({ section }: { section: Section }) {
    const color = getUrgencyColor(section.urgency);
    return (
      <View style={[styles.sectionHeader, { backgroundColor: theme.backgroundRoot }]}>
        <View style={[styles.sectionDot, { backgroundColor: color }]} />
        <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
          {section.title}
        </ThemedText>
        <ThemedText style={[styles.sectionCount, { color: theme.textSubtle }]}>
          {section.data.length}
        </ThemedText>
      </View>
    );
  }

  function renderTaskCard({ item }: { item: Task }) {
    const urgency = getUrgencyLevel(item);

    return (
      <SwipeableTaskCard
        task={item}
        urgency={urgency}
        onPress={() => navigation.navigate("TaskDetail", { taskId: item.id })}
        onDone={() => handleMarkDone(item.id)}
        onSnooze={() => handleOpenSnooze(item.id)}
      />
    );
  }

  function renderEmpty() {
    return (
      <View style={styles.emptyContainer}>
        <View style={[styles.emptyIcon, { backgroundColor: theme.surfaceSecondary }]}>
          <Feather name="inbox" size={32} color={theme.textSubtle} />
        </View>
        <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
          {filter === "done" ? t("noCompletedTasks") : t("noTasks")}
        </ThemedText>
        <ThemedText style={[styles.emptyText, { color: theme.textSecondary }]}>
          {filter === "done" ? t("completeBySwipe") : t("tapInputToAdd")}
        </ThemedText>
      </View>
    );
  }

  const sections = getSections();
  const activeTasks = tasks.filter((t) => t.status === "active");
  const doneTasks = tasks.filter((t) => t.status === "done");

  return (
    <ThemedView style={styles.container}>
      <View style={[styles.filterContainer, { borderBottomColor: theme.border }]}>
        <Pressable
          style={({ pressed }) => [
            styles.filterChip,
            {
              backgroundColor: filter === "active" ? Colors.primary : theme.surfaceSecondary,
              borderColor: filter === "active" ? Colors.primary : theme.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
          onPress={() => setFilter("active")}
        >
          <ThemedText style={[styles.filterText, { color: filter === "active" ? "#FFFFFF" : theme.text }]}>
            {t("active")} ({activeTasks.length})
          </ThemedText>
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.filterChip,
            {
              backgroundColor: filter === "done" ? Colors.primary : theme.surfaceSecondary,
              borderColor: filter === "done" ? Colors.primary : theme.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
          onPress={() => setFilter("done")}
        >
          <ThemedText style={[styles.filterText, { color: filter === "done" ? "#FFFFFF" : theme.text }]}>
            {t("done")} ({doneTasks.length})
          </ThemedText>
        </Pressable>
      </View>

      <SectionList
        sections={sections}
        renderItem={renderTaskCard}
        renderSectionHeader={renderSectionHeader}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.taskList,
          { paddingBottom: tabBarHeight + Spacing.xl },
          sections.length === 0 && styles.emptyList,
        ]}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
      />

      <Modal
        visible={snoozeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSnoozeModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setSnoozeModalVisible(false)}
        >
          <Pressable 
            style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ThemedText style={[styles.modalTitle, { color: theme.textInk }]}>
              {t("snoozeUntil")}
            </ThemedText>
            {getSnoozeOptions(t).map((option) => (
              <Pressable
                key={option.label}
                style={({ pressed }) => [
                  styles.snoozeOption,
                  { backgroundColor: theme.surfaceSecondary, opacity: pressed ? 0.8 : 1 },
                ]}
                onPress={() => handleSnooze(option.value)}
              >
                <ThemedText style={[styles.snoozeOptionText, { color: theme.text }]}>
                  {option.label}
                </ThemedText>
              </Pressable>
            ))}
            <Pressable
              style={[styles.cancelButton, { borderColor: theme.border }]}
              onPress={() => setSnoozeModalVisible(false)}
            >
              <ThemedText style={{ color: theme.textSecondary }}>{t("cancel")}</ThemedText>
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
  filterContainer: {
    flexDirection: "row",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1,
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  filterText: {
    ...Typography.uiLabel,
  },
  taskList: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  emptyList: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  sectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sectionTitle: {
    ...Typography.uiLabel,
    fontWeight: "600",
    flex: 1,
  },
  sectionCount: {
    ...Typography.small,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.lg,
  },
  emptyTitle: {
    ...Typography.h3,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    ...Typography.body,
    textAlign: "center",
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
