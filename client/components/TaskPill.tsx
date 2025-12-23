import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import type { Task, DueSource, LanguageCode } from "@/lib/types";
import { formatDueDate } from "@/lib/types";
import { getTranslation, getEffectiveLanguageCode } from "@/lib/translations";

interface TaskPillProps {
  task: Task;
  onPress: () => void;
  language?: LanguageCode;
  detectedLanguage?: LanguageCode | null;
}

export function TaskPill({ 
  task, 
  onPress,
  language = "auto",
  detectedLanguage = null,
}: TaskPillProps) {
  const { theme, isDark } = useTheme();
  const effectiveLanguage = getEffectiveLanguageCode(language, detectedLanguage);
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(effectiveLanguage, key);
  const estimatedLabel = task.dueSource !== "explicit" ? t("estimated") : null;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        { 
          backgroundColor: isDark ? theme.surfaceSecondary : theme.surface,
          borderColor: theme.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
      onPress={onPress}
    >
      <View style={styles.content}>
        <ThemedText style={[styles.title, { color: theme.textInk }]} numberOfLines={1}>
          {task.title}
        </ThemedText>
        <View style={styles.meta}>
          <ThemedText style={[styles.due, { color: theme.textSecondary }]}>
            {formatDueDate(task.dueAt)}
          </ThemedText>
          {estimatedLabel ? (
            <View style={[styles.estimatedBadge, { backgroundColor: `${Colors.dueSoonOrange}20` }]}>
              <ThemedText style={[styles.estimatedText, { color: Colors.dueSoonOrange }]}>
                {estimatedLabel}
              </ThemedText>
            </View>
          ) : null}
        </View>
      </View>
      <Feather name="chevron-right" size={16} color={theme.textSubtle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginTop: Spacing.xs,
  },
  content: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  title: {
    ...Typography.caption,
    fontWeight: "500",
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
    gap: Spacing.xs,
  },
  due: {
    ...Typography.small,
  },
  estimatedBadge: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 1,
    borderRadius: BorderRadius.xs,
  },
  estimatedText: {
    fontSize: 10,
    fontWeight: "600",
  },
});
