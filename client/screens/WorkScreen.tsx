import React, { useState, useCallback } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  Pressable,
  RefreshControl,
} from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import * as storage from "@/lib/storage";
import {
  Task,
  UrgencyLevel,
  getUrgencyLevel,
  formatDueDate,
  sortTasksByUrgency,
} from "@/lib/types";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";

type FilterOption = "all" | "overdue" | "dueSoon" | "later" | "done";

const FILTERS: { key: FilterOption; label: string }[] = [
  { key: "all", label: "All" },
  { key: "overdue", label: "Overdue" },
  { key: "dueSoon", label: "Due Soon" },
  { key: "later", label: "Later" },
  { key: "done", label: "Done" },
];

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

export default function WorkScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tabBarHeight = useBottomTabBarHeight();
  
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<FilterOption>("all");
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [])
  );

  async function loadTasks() {
    const stored = await storage.getTasks();
    setTasks(sortTasksByUrgency(stored));
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadTasks();
    setRefreshing(false);
  }

  function filterTasks(tasks: Task[]): Task[] {
    if (filter === "all") {
      return tasks.filter((t) => t.status === "active");
    }
    if (filter === "done") {
      return tasks.filter((t) => t.status === "done");
    }
    return tasks.filter((t) => {
      if (t.status !== "active") return false;
      const urgency = getUrgencyLevel(t);
      return urgency === filter;
    });
  }

  function renderTaskCard({ item }: { item: Task }) {
    const urgency = getUrgencyLevel(item);
    const urgencyColor = getUrgencyColor(urgency);

    return (
      <Pressable
        style={({ pressed }) => [
          styles.taskCard,
          { backgroundColor: theme.surface, opacity: pressed ? 0.7 : 1 },
        ]}
        onPress={() => navigation.navigate("TaskDetail", { taskId: item.id })}
      >
        <View style={styles.taskContent}>
          <ThemedText style={styles.taskTitle} numberOfLines={2}>
            {item.title}
          </ThemedText>
          <View style={[styles.dueBadge, { backgroundColor: urgencyColor }]}>
            <ThemedText style={styles.dueBadgeText}>
              {item.status === "done" ? "Completed" : formatDueDate(item.dueAt)}
            </ThemedText>
          </View>
        </View>
        <Feather name="chevron-right" size={20} color={theme.textSecondary} />
      </Pressable>
    );
  }

  function renderEmpty() {
    return (
      <View style={styles.emptyContainer}>
        <Feather name="inbox" size={48} color={theme.textSecondary} />
        <ThemedText style={[styles.emptyText, { color: theme.textSecondary }]}>
          {filter === "all"
            ? "Nothing here yet.\nTap Input to add your first task."
            : `No ${filter === "done" ? "completed" : filter} tasks.`}
        </ThemedText>
      </View>
    );
  }

  const filteredTasks = filterTasks(tasks);

  return (
    <ThemedView style={styles.container}>
      <View style={styles.filterContainer}>
        <FlatList
          horizontal
          data={FILTERS}
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.filterChip,
                {
                  backgroundColor:
                    filter === item.key ? Colors.primary : theme.surface,
                },
              ]}
              onPress={() => setFilter(item.key)}
            >
              <ThemedText
                style={[
                  styles.filterText,
                  {
                    color: filter === item.key ? "#FFFFFF" : theme.text,
                  },
                ]}
              >
                {item.label}
              </ThemedText>
            </Pressable>
          )}
          keyExtractor={(item) => item.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterList}
        />
      </View>

      <FlatList
        data={filteredTasks}
        renderItem={renderTaskCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.taskList,
          { paddingBottom: tabBarHeight + Spacing.xl },
          filteredTasks.length === 0 && styles.emptyList,
        ]}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        showsVerticalScrollIndicator={false}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  filterContainer: {
    paddingVertical: Spacing.sm,
  },
  filterList: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    marginRight: Spacing.sm,
  },
  filterText: {
    ...Typography.caption,
    fontWeight: "600",
  },
  taskList: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  emptyList: {
    flex: 1,
  },
  taskCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  taskContent: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  taskTitle: {
    ...Typography.body,
    fontWeight: "600",
    marginBottom: Spacing.xs,
  },
  dueBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.xs,
  },
  dueBadgeText: {
    ...Typography.small,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
  },
  emptyText: {
    ...Typography.body,
    textAlign: "center",
    marginTop: Spacing.lg,
  },
});
