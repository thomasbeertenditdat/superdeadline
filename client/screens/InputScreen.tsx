import React, { useState, useRef, useEffect } from "react";
import {
  View,
  StyleSheet,
  TextInput,
  Pressable,
  FlatList,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import { getApiUrl } from "@/lib/query-client";
import * as storage from "@/lib/storage";
import type { ChatMessage, Task } from "@/lib/types";

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export default function InputScreen() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const flatListRef = useRef<FlatList>(null);
  
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadMessages();
  }, []);

  async function loadMessages() {
    const stored = await storage.getMessages();
    setMessages(stored);
  }

  async function handleSend() {
    if (!inputText.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: generateId(),
      content: inputText.trim(),
      role: "user",
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    await storage.addMessage(userMessage);
    setInputText("");
    setIsLoading(true);

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    try {
      const apiUrl = getApiUrl();
      const response = await fetch(new URL("/api/parse-task", apiUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: userMessage.content }),
      });

      if (!response.ok) throw new Error("Failed to parse task");

      const parsed = await response.json();
      const tasksData = parsed.tasks || [parsed];
      
      const newTasks: Task[] = [];
      for (const taskData of tasksData) {
        const newTask: Task = {
          id: generateId(),
          title: taskData.title,
          notes: taskData.notes || null,
          dueAt: taskData.due_at,
          dueSource: taskData.due_source,
          status: "active",
          completedAt: null,
          snoozedUntil: null,
          lastRemindedAt: null,
          nextReminderAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await storage.addTask(newTask);
        newTasks.push(newTask);
      }

      let responseText: string;
      if (newTasks.length === 1) {
        const task = newTasks[0];
        responseText = `Got it! I've added "${task.title}" to your list.`;
        if (task.dueSource === "default") {
          responseText += " I set a deadline of 7 days since you didn't specify one.";
        }
      } else {
        const taskTitles = newTasks.map((t) => `"${t.title}"`).join(" and ");
        responseText = `Got it! I've added ${newTasks.length} tasks: ${taskTitles}.`;
      }

      const assistantMessage: ChatMessage = {
        id: generateId(),
        content: responseText,
        role: "assistant",
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      await storage.addMessage(assistantMessage);

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      console.error("Error parsing task:", error);
      const errorMessage: ChatMessage = {
        id: generateId(),
        content: "Sorry, I couldn't understand that. Could you try again?",
        role: "assistant",
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
      await storage.addMessage(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }

  function renderMessage({ item }: { item: ChatMessage }) {
    const isUser = item.role === "user";
    return (
      <View
        style={[
          styles.messageBubble,
          isUser ? styles.userBubble : styles.assistantBubble,
          {
            backgroundColor: isUser 
              ? Colors.primary 
              : isDark ? theme.surfaceSecondary : theme.surface,
            borderWidth: isUser ? 0 : 1,
            borderColor: theme.border,
          },
        ]}
      >
        <ThemedText
          style={[
            styles.messageText,
            { color: isUser ? "#FFFFFF" : theme.text },
          ]}
        >
          {item.content}
        </ThemedText>
      </View>
    );
  }

  const welcomeMessage: ChatMessage = {
    id: "welcome",
    content: "What needs to get done? Just tell me in your own words.",
    role: "assistant",
    timestamp: new Date().toISOString(),
  };

  const displayMessages = messages.length > 0 ? messages : [welcomeMessage];

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatListRef}
          data={displayMessages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.messageList,
            {
              paddingTop: insets.top + Spacing.xl,
              paddingBottom: Spacing.lg,
            },
          ]}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
          onLayout={() => flatListRef.current?.scrollToEnd()}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />

        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: theme.backgroundRoot,
              borderTopColor: theme.border,
              paddingBottom: tabBarHeight + Spacing.xs,
            },
          ]}
        >
          <View
            style={[
              styles.inputWrapper,
              { 
                backgroundColor: theme.inputBackground,
                borderWidth: 1,
                borderColor: theme.border,
              },
            ]}
          >
            <TextInput
              style={[styles.textInput, { color: theme.text }]}
              placeholder="What needs to get done?"
              placeholderTextColor={theme.textSecondary}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={500}
              editable={!isLoading}
              returnKeyType="send"
              blurOnSubmit={false}
            />
            <Pressable
              style={({ pressed }) => [
                styles.sendButton,
                {
                  backgroundColor: inputText.trim() ? Colors.primary : theme.backgroundSecondary,
                  opacity: pressed && inputText.trim() ? 0.8 : 1,
                },
              ]}
              onPress={handleSend}
              disabled={!inputText.trim() || isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Feather
                  name="arrow-up"
                  size={20}
                  color={inputText.trim() ? "#FFFFFF" : theme.textSecondary}
                />
              )}
            </Pressable>
          </View>

          <Pressable style={styles.micButton} disabled>
            <Feather name="mic" size={18} color={theme.textSubtle} />
            <ThemedText style={[styles.micLabel, { color: theme.textSubtle }]}>
              Coming soon
            </ThemedText>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  messageList: {
    paddingHorizontal: Spacing.lg,
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  messageBubble: {
    maxWidth: "80%",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  userBubble: {
    alignSelf: "flex-end",
  },
  assistantBubble: {
    alignSelf: "flex-start",
  },
  messageText: {
    ...Typography.body,
  },
  inputContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderRadius: BorderRadius.lg,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.xs,
    paddingVertical: Spacing.xs,
    minHeight: Spacing.inputHeight,
  },
  textInput: {
    flex: 1,
    ...Typography.body,
    maxHeight: 100,
    paddingVertical: Spacing.sm,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: Spacing.sm,
  },
  micButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.sm,
    opacity: 0.6,
  },
  micLabel: {
    ...Typography.small,
    marginLeft: Spacing.xs,
  },
});
