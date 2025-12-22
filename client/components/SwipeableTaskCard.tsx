import React from "react";
import { View, StyleSheet, Pressable, Dimensions, Platform } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import type { Task, UrgencyLevel, DueSource } from "@/lib/types";
import { formatDueDateLong } from "@/lib/types";

const SCREEN_WIDTH = Dimensions.get("window").width;
const SWIPE_THRESHOLD = 80;

interface SwipeableTaskCardProps {
  task: Task;
  urgency: UrgencyLevel;
  onPress: () => void;
  onDone: () => void;
  onSnooze: () => void;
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

function getEstimatedLabel(source: DueSource): string | null {
  if (source === "explicit") return null;
  return source === "inferred" ? "Est." : "Est.";
}

export function SwipeableTaskCard({
  task,
  urgency,
  onPress,
  onDone,
  onSnooze,
}: SwipeableTaskCardProps) {
  const { theme, isDark } = useTheme();
  const translateX = useSharedValue(0);
  const urgencyColor = getUrgencyColor(urgency);
  const estimatedLabel = getEstimatedLabel(task.dueSource);

  const triggerHaptic = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const handleDone = () => {
    triggerHaptic();
    onDone();
  };

  const handleSnooze = () => {
    triggerHaptic();
    onSnooze();
  };

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate((event) => {
      translateX.value = Math.max(-SCREEN_WIDTH * 0.4, Math.min(SCREEN_WIDTH * 0.4, event.translationX));
    })
    .onEnd((event) => {
      if (event.translationX > SWIPE_THRESHOLD) {
        runOnJS(handleDone)();
      } else if (event.translationX < -SWIPE_THRESHOLD) {
        runOnJS(handleSnooze)();
      }
      translateX.value = withSpring(0, { damping: 20 });
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const leftActionStyle = useAnimatedStyle(() => ({
    opacity: translateX.value > 30 ? 1 : 0,
    transform: [{ scale: translateX.value > SWIPE_THRESHOLD ? 1.1 : 1 }],
  }));

  const rightActionStyle = useAnimatedStyle(() => ({
    opacity: translateX.value < -30 ? 1 : 0,
    transform: [{ scale: translateX.value < -SWIPE_THRESHOLD ? 1.1 : 1 }],
  }));

  return (
    <View style={styles.container}>
      <View style={styles.actionsContainer}>
        <Animated.View style={[styles.leftAction, leftActionStyle]}>
          <View style={[styles.actionIcon, { backgroundColor: Colors.successGreen }]}>
            <Feather name="check" size={20} color="#FFFFFF" />
          </View>
          <ThemedText style={[styles.actionLabel, { color: Colors.successGreen }]}>
            Done
          </ThemedText>
        </Animated.View>
        <Animated.View style={[styles.rightAction, rightActionStyle]}>
          <ThemedText style={[styles.actionLabel, { color: Colors.dueSoonOrange }]}>
            Snooze
          </ThemedText>
          <View style={[styles.actionIcon, { backgroundColor: Colors.dueSoonOrange }]}>
            <Feather name="clock" size={20} color="#FFFFFF" />
          </View>
        </Animated.View>
      </View>

      <GestureDetector gesture={panGesture}>
        <Animated.View style={cardStyle}>
          <Pressable
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: isDark ? theme.surfaceSecondary : theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.95 : 1,
              },
            ]}
            onPress={onPress}
          >
            <View style={[styles.urgencyStripe, { backgroundColor: urgencyColor }]} />
            <View style={styles.content}>
              <ThemedText style={[styles.title, { color: theme.textInk }]} numberOfLines={2}>
                {task.title}
              </ThemedText>
              <View style={styles.meta}>
                <ThemedText style={[styles.due, { color: theme.textSecondary }]}>
                  {formatDueDateLong(task.dueAt)}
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
            <Feather name="chevron-right" size={20} color={theme.textSubtle} />
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.sm,
  },
  actionsContainer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.xl,
  },
  leftAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  rightAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: {
    ...Typography.uiLabel,
    fontWeight: "600",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    paddingLeft: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    overflow: "hidden",
    ...Platform.select({
      android: { elevation: 2 },
      default: {},
    }),
  },
  urgencyStripe: {
    width: 4,
    height: "100%",
    borderRadius: 2,
    marginRight: Spacing.md,
  },
  content: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  title: {
    ...Typography.body,
    fontWeight: "500",
    marginBottom: Spacing.xs,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  due: {
    ...Typography.caption,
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
