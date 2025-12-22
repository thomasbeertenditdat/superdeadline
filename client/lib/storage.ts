import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Task, ChatMessage, UserSettings } from "./types";
import { DEFAULT_SETTINGS } from "./types";

const TASKS_KEY = "@superdeadline_tasks";
const MESSAGES_KEY = "@superdeadline_messages";
const SETTINGS_KEY = "@superdeadline_settings";

export async function getTasks(): Promise<Task[]> {
  try {
    const data = await AsyncStorage.getItem(TASKS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error("Error getting tasks:", error);
    return [];
  }
}

export async function saveTasks(tasks: Task[]): Promise<void> {
  try {
    await AsyncStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  } catch (error) {
    console.error("Error saving tasks:", error);
  }
}

export async function addTask(task: Task): Promise<void> {
  const tasks = await getTasks();
  tasks.push(task);
  await saveTasks(tasks);
}

export async function addTasks(newTasks: Task[]): Promise<void> {
  const tasks = await getTasks();
  tasks.push(...newTasks);
  await saveTasks(tasks);
}

export async function updateTask(taskId: string, updates: Partial<Task>): Promise<void> {
  const tasks = await getTasks();
  const index = tasks.findIndex((t) => t.id === taskId);
  if (index !== -1) {
    tasks[index] = { ...tasks[index], ...updates, updatedAt: new Date().toISOString() };
    await saveTasks(tasks);
  }
}

export async function deleteTask(taskId: string): Promise<void> {
  const tasks = await getTasks();
  const filtered = tasks.filter((t) => t.id !== taskId);
  await saveTasks(filtered);
}

export async function deleteTasks(taskIds: string[]): Promise<void> {
  const tasks = await getTasks();
  const filtered = tasks.filter((t) => !taskIds.includes(t.id));
  await saveTasks(filtered);
}

export async function getMessages(): Promise<ChatMessage[]> {
  try {
    const data = await AsyncStorage.getItem(MESSAGES_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error("Error getting messages:", error);
    return [];
  }
}

export async function saveMessages(messages: ChatMessage[]): Promise<void> {
  try {
    await AsyncStorage.setItem(MESSAGES_KEY, JSON.stringify(messages));
  } catch (error) {
    console.error("Error saving messages:", error);
  }
}

export async function addMessage(message: ChatMessage): Promise<void> {
  const messages = await getMessages();
  messages.push(message);
  await saveMessages(messages);
}

export async function clearMessages(): Promise<void> {
  await AsyncStorage.removeItem(MESSAGES_KEY);
}

export async function getSettings(): Promise<UserSettings> {
  try {
    const data = await AsyncStorage.getItem(SETTINGS_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      return { ...DEFAULT_SETTINGS, ...parsed };
    }
    return DEFAULT_SETTINGS;
  } catch (error) {
    console.error("Error getting settings:", error);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error("Error saving settings:", error);
  }
}

export async function clearAllData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([TASKS_KEY, MESSAGES_KEY, SETTINGS_KEY]);
  } catch (error) {
    console.error("Error clearing data:", error);
  }
}

export async function clearTasksAndMessages(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([TASKS_KEY, MESSAGES_KEY]);
  } catch (error) {
    console.error("Error clearing data:", error);
  }
}
