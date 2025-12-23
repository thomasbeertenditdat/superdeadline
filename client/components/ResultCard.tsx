import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import { TaskPill } from "./TaskPill";
import type { Task, LanguageCode } from "@/lib/types";
import { getTranslation, getEffectiveLanguageCode } from "@/lib/translations";

interface ResultCardProps {
  tasks: Task[];
  onTaskPress: (taskId: string) => void;
  onUndo?: () => void;
  showUndo?: boolean;
  language?: LanguageCode;
  detectedLanguage?: LanguageCode | null;
}

export function ResultCard({ 
  tasks, 
  onTaskPress, 
  onUndo, 
  showUndo = false,
  language = "auto",
  detectedLanguage = null,
}: ResultCardProps) {
  const { theme, isDark } = useTheme();
  const effectiveLanguage = getEffectiveLanguageCode(language, detectedLanguage);
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(effectiveLanguage, key);

  if (tasks.length === 0) return null;

  const message = t("addedTasks").replace("{n}", String(tasks.length));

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
              {t("undo")}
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
            language={language}
            detectedLanguage={detectedLanguage}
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
