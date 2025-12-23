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
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/hooks/useTheme";
import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { ResultCard } from "@/components/ResultCard";
import { VoiceModeModal } from "@/components/VoiceModeModal";
import { Colors, Spacing, BorderRadius, Typography } from "@/constants/theme";
import { getApiUrl } from "@/lib/query-client";
import * as storage from "@/lib/storage";
import type { ChatMessage, Task, LanguageCode } from "@/lib/types";
import { detectLanguage } from "@/lib/types";
import { getTranslation, getEffectiveLanguageCode, getDeviceLocaleLanguage } from "@/lib/translations";
import type { RootStackParamList } from "@/navigation/RootStackNavigator";

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

interface MessageItem {
  id: string;
  type: "user" | "result" | "error";
  content?: string;
  tasks?: Task[];
  timestamp: string;
}

export default function InputScreen() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const flatListRef = useRef<FlatList>(null);
  
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>("auto");
  const [detectedLanguage, setDetectedLanguage] = useState<LanguageCode | null>(null);
  const [lastCreatedTaskIds, setLastCreatedTaskIds] = useState<string[]>([]);
  const [voiceModeVisible, setVoiceModeVisible] = useState(false);

  const effectiveLanguage = getEffectiveLanguageCode(language, detectedLanguage);
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(effectiveLanguage, key);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    const settings = await storage.getSettings();
    setLanguage(settings.language);
    setDetectedLanguage(settings.detectedLanguage);
    
    const storedMessages = await storage.getMessages();
    const tasks = await storage.getTasks();
    
    const items: MessageItem[] = storedMessages.map((msg) => {
      if (msg.role === "result" && msg.taskIds) {
        const msgTasks = tasks.filter((t) => msg.taskIds?.includes(t.id));
        return {
          id: msg.id,
          type: "result" as const,
          tasks: msgTasks,
          timestamp: msg.timestamp,
        };
      }
      return {
        id: msg.id,
        type: msg.role === "user" ? "user" as const : "error" as const,
        content: msg.content,
        timestamp: msg.timestamp,
      };
    });
    
    setMessages(items);
  }

  async function resolveLanguageForInput(inputText: string): Promise<LanguageCode> {
    const settings = await storage.getSettings();
    
    if (settings.language !== "auto") {
      return settings.language;
    }
    
    if (settings.detectedLanguage) {
      return settings.detectedLanguage;
    }
    
    const detected = detectLanguage(inputText);
    if (detected) {
      await storage.saveSettings({ ...settings, detectedLanguage: detected });
      setDetectedLanguage(detected);
      return detected;
    }
    
    const deviceLang = getDeviceLocaleLanguage();
    await storage.saveSettings({ ...settings, detectedLanguage: deviceLang });
    setDetectedLanguage(deviceLang);
    return deviceLang;
  }

  async function handleSend() {
    if (!inputText.trim() || isLoading) return;

    const userContent = inputText.trim();
    const userMessage: MessageItem = {
      id: generateId(),
      type: "user",
      content: userContent,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    await storage.addMessage({
      id: userMessage.id,
      content: userContent,
      role: "user",
      timestamp: userMessage.timestamp,
    });
    
    setInputText("");
    setIsLoading(true);

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    try {
      const resolvedLanguage = await resolveLanguageForInput(userContent);
      const apiUrl = getApiUrl();
      const response = await fetch(new URL("/api/parse-task", apiUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: userContent, language: resolvedLanguage }),
      });

      if (!response.ok) throw new Error("Failed to parse task");

      const parsed = await response.json();
      const tasksData = parsed.tasks || [parsed];
      
      if (!Array.isArray(tasksData) || tasksData.length === 0) {
        throw new Error("Invalid response format");
      }
      
      const newTasks: Task[] = [];
      const taskIds: string[] = [];
      
      for (const taskData of tasksData) {
        if (!taskData.title || typeof taskData.title !== "string") {
          throw new Error("Missing task title");
        }
        if (!taskData.due_at || typeof taskData.due_at !== "string") {
          throw new Error("Missing due date");
        }
        
        const newTask: Task = {
          id: generateId(),
          title: taskData.title.substring(0, 100),
          notes: taskData.notes || null,
          dueAt: taskData.due_at,
          dueSource: taskData.due_source || "default",
          status: "active",
          completedAt: null,
          snoozedUntil: null,
          lastRemindedAt: null,
          nextReminderAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        newTasks.push(newTask);
        taskIds.push(newTask.id);
      }

      await storage.addTasks(newTasks);
      setLastCreatedTaskIds(taskIds);

      const resultMessage: MessageItem = {
        id: generateId(),
        type: "result",
        tasks: newTasks,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, resultMessage]);
      await storage.addMessage({
        id: resultMessage.id,
        content: "",
        role: "result",
        timestamp: resultMessage.timestamp,
        taskIds,
      });

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      console.error("Error parsing task:", error);
      const errorMessage: MessageItem = {
        id: generateId(),
        type: "error",
        content: t("couldNotUnderstand"),
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
      await storage.addMessage({
        id: errorMessage.id,
        content: errorMessage.content!,
        role: "assistant",
        timestamp: errorMessage.timestamp,
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleUndo() {
    if (lastCreatedTaskIds.length === 0) return;
    
    await storage.deleteTasks(lastCreatedTaskIds);
    
    setMessages((prev) => {
      const lastResultIndex = prev.findIndex(
        (m) => m.type === "result" && m.tasks?.some((t) => lastCreatedTaskIds.includes(t.id))
      );
      if (lastResultIndex >= 0) {
        return prev.filter((_, i) => i !== lastResultIndex);
      }
      return prev;
    });
    
    setLastCreatedTaskIds([]);
    
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }

  function handleTaskPress(taskId: string) {
    navigation.navigate("TaskDetail", { taskId });
  }

  async function handleVoiceTranscript(text: string) {
    setInputText(text);
    setVoiceModeVisible(false);
    setTimeout(() => {
      handleSendFromVoice(text);
    }, 100);
  }

  async function handleSendFromVoice(voiceText: string) {
    if (!voiceText.trim() || isLoading) return;

    const userContent = voiceText.trim();
    const userMessage: MessageItem = {
      id: generateId(),
      type: "user",
      content: userContent,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    await storage.addMessage({
      id: userMessage.id,
      content: userContent,
      role: "user",
      timestamp: userMessage.timestamp,
    });
    
    setInputText("");
    setIsLoading(true);

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    try {
      const resolvedLanguage = await resolveLanguageForInput(userContent);
      const apiUrl = getApiUrl();
      const response = await fetch(new URL("/api/parse-task", apiUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: userContent, language: resolvedLanguage }),
      });

      if (!response.ok) throw new Error("Failed to parse task");

      const parsed = await response.json();
      const tasksData = parsed.tasks || [parsed];
      
      if (!Array.isArray(tasksData) || tasksData.length === 0) {
        throw new Error("Invalid response format");
      }
      
      const newTasks: Task[] = [];
      const taskIds: string[] = [];
      
      for (const taskData of tasksData) {
        if (!taskData.title || typeof taskData.title !== "string") {
          throw new Error("Missing task title");
        }
        if (!taskData.due_at || typeof taskData.due_at !== "string") {
          throw new Error("Missing due date");
        }
        
        const newTask: Task = {
          id: generateId(),
          title: taskData.title.substring(0, 100),
          notes: taskData.notes || null,
          dueAt: taskData.due_at,
          dueSource: taskData.due_source || "default",
          status: "active",
          completedAt: null,
          snoozedUntil: null,
          lastRemindedAt: null,
          nextReminderAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        newTasks.push(newTask);
        taskIds.push(newTask.id);
      }

      await storage.addTasks(newTasks);
      setLastCreatedTaskIds(taskIds);

      const resultMessage: MessageItem = {
        id: generateId(),
        type: "result",
        tasks: newTasks,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, resultMessage]);
      await storage.addMessage({
        id: resultMessage.id,
        content: "",
        role: "result",
        timestamp: resultMessage.timestamp,
        taskIds,
      });

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      console.error("Error parsing task:", error);
      const errorMessage: MessageItem = {
        id: generateId(),
        type: "error",
        content: t("couldNotUnderstand"),
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
      await storage.addMessage({
        id: errorMessage.id,
        content: errorMessage.content!,
        role: "assistant",
        timestamp: errorMessage.timestamp,
      });
    } finally {
      setIsLoading(false);
    }
  }

  function renderMessage({ item, index }: { item: MessageItem; index: number }) {
    if (item.type === "user") {
      return (
        <View style={[styles.messageBubble, styles.userBubble, { backgroundColor: Colors.primary }]}>
          <ThemedText style={[styles.messageText, { color: "#FFFFFF" }]}>
            {item.content}
          </ThemedText>
        </View>
      );
    }

    if (item.type === "result" && item.tasks) {
      const isLastResult = messages.slice(index + 1).every((m) => m.type === "user");
      const canUndo = isLastResult && lastCreatedTaskIds.length > 0 && 
        item.tasks.some((t) => lastCreatedTaskIds.includes(t.id));
      
      return (
        <ResultCard
          tasks={item.tasks}
          onTaskPress={handleTaskPress}
          showUndo={canUndo}
          onUndo={canUndo ? handleUndo : undefined}
          language={language}
          detectedLanguage={detectedLanguage}
        />
      );
    }

    return (
      <View
        style={[
          styles.messageBubble,
          styles.assistantBubble,
          {
            backgroundColor: isDark ? theme.surfaceSecondary : theme.surface,
            borderWidth: 1,
            borderColor: theme.border,
          },
        ]}
      >
        <ThemedText style={[styles.messageText, { color: theme.text }]}>
          {item.content}
        </ThemedText>
      </View>
    );
  }

  const welcomeMessage: MessageItem = {
    id: "welcome",
    type: "error",
    content: t("whatNeedsToBeDone"),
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
              placeholder={t("whatNeedsToBeDone")}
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

          <Pressable 
            style={styles.micButton} 
            onPress={() => setVoiceModeVisible(true)}
          >
            <Feather name="mic" size={18} color={Colors.primary} />
            <ThemedText style={[styles.micLabel, { color: Colors.primary }]}>
              {t("voiceMode")}
            </ThemedText>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <VoiceModeModal
        visible={voiceModeVisible}
        onClose={() => setVoiceModeVisible(false)}
        onTranscript={handleVoiceTranscript}
        language={effectiveLanguage}
      />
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
  },
  micLabel: {
    ...Typography.small,
    marginLeft: Spacing.xs,
  },
});
