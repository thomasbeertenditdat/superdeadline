import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import { TaskPill } from "./TaskPill";
import type { Task } from "@/lib/types";

interface ResultCardProps {
  tasks: Task[];
  onTaskPress: (taskId: string) => void;
  onUndo?: () => void;
  showUndo?: boolean;
}

export function ResultCard({ tasks, onTaskPress, onUndo, showUndo = false }: ResultCardProps) {
  const { theme, isDark } = useTheme();

  if (tasks.length === 0) return null;

  const message = tasks.length === 1 
    ? "Added 1 task" 
    : `Added ${tasks.length} tasks`;

  return (
    <View
      style={[
        styles.container,
        { 
          backgroundColor: isDark ? theme.surfaceSecondary : theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: `${Colors.successGreen}15` }]}>
          <Feather name="check-circle" size={16} color={Colors.successGreen} />
        </View>
        <ThemedText style={[styles.message, { color: theme.text }]}>
          {message}
        </ThemedText>
        {showUndo && onUndo ? (
          <Pressable
            style={({ pressed }) => [styles.undoButton, { opacity: pressed ? 0.7 : 1 }]}
            onPress={onUndo}
          >
            <ThemedText style={[styles.undoText, { color: Colors.primary }]}>
              Undo
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.taskList}>
        {tasks.map((task) => (
          <TaskPill
            key={task.id}
            task={task}
            onPress={() => onTaskPress(task.id)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: "flex-start",
    maxWidth: "90%",
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.xs,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.sm,
  },
  message: {
    ...Typography.caption,
    fontWeight: "500",
    flex: 1,
  },
  undoButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  undoText: {
    ...Typography.small,
    fontWeight: "600",
  },
  taskList: {
    marginTop: Spacing.xs,
  },
});
