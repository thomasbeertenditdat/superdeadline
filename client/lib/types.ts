export type DueSource = "explicit" | "inferred" | "default";
export type TaskStatus = "active" | "done";

export type LanguageCode = "auto" | "en" | "nl" | "fr" | "de" | "es" | "it" | "pt" | "pl" | "tr" | "ar";

export const SUPPORTED_LANGUAGES: { code: LanguageCode; name: string; nativeName: string }[] = [
  { code: "auto", name: "Auto (recommended)", nativeName: "Auto" },
  { code: "en", name: "English", nativeName: "English" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "pl", name: "Polish", nativeName: "Polski" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
];

export interface Task {
  id: string;
  title: string;
  notes: string | null;
  dueAt: string;
  dueSource: DueSource;
  status: TaskStatus;
  completedAt: string | null;
  snoozedUntil: string | null;
  lastRemindedAt: string | null;
  nextReminderAt: null;
  createdAt: string;
  updatedAt: string;
}

export interface ParsedTask {
  title: string;
  notes: string | null;
  dueAt: string;
  dueSource: DueSource;
}

export interface ChatMessage {
  id: string;
  content: string;
  role: "user" | "assistant" | "result";
  timestamp: string;
  taskIds?: string[];
}

export interface UserSettings {
  checkInTime: string;
  language: LanguageCode;
  detectedLanguage: LanguageCode | null;
  quietHoursStart: string;
  quietHoursEnd: string;
}

export const DEFAULT_SETTINGS: UserSettings = {
  checkInTime: "20:30",
  language: "auto",
  detectedLanguage: null,
  quietHoursStart: "22:00",
  quietHoursEnd: "08:00",
};

export type UrgencyLevel = "overdue" | "dueSoon" | "later" | "done";

export function getUrgencyLevel(task: Task): UrgencyLevel {
  if (task.status === "done") return "done";
  
  const now = new Date();
  const dueDate = new Date(task.dueAt);
  const diffMs = dueDate.getTime() - now.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  
  if (diffMs <= 0) return "overdue";
  if (diffDays <= 3) return "dueSoon";
  return "later";
}

export function formatDueDate(dueAt: string, language: LanguageCode = "en"): string {
  const locale = language === "auto" ? "en" : language;
  const now = new Date();
  const dueDate = new Date(dueAt);
  const diffMs = dueDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    if (absDays === 1) return "1 day overdue";
    return `${absDays} days overdue`;
  }
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays <= 7) return `In ${diffDays} days`;
  
  return dueDate.toLocaleDateString(locale, { month: "short", day: "numeric" });
}

export function formatDueDateLong(dueAt: string, language: LanguageCode = "en"): string {
  const locale = language === "auto" ? "en" : language;
  const now = new Date();
  const dueDate = new Date(dueAt);
  const diffMs = dueDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  
  const dateStr = dueDate.toLocaleDateString(locale, { 
    weekday: "short", 
    month: "short", 
    day: "numeric" 
  });
  
  const timeStr = dueDate.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
  
  const dateTimeStr = `${dateStr}, ${timeStr}`;
  
  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    return `${dateTimeStr} • ${absDays} ${absDays === 1 ? "day" : "days"} overdue`;
  }
  if (diffDays === 0) return `${dateTimeStr} • Today`;
  if (diffDays === 1) return `${dateTimeStr} • Tomorrow`;
  if (diffDays <= 7) return `${dateTimeStr} • In ${diffDays} days`;
  
  return dateTimeStr;
}

export function sortTasksByUrgency(tasks: Task[]): Task[] {
  const urgencyOrder: Record<UrgencyLevel, number> = {
    overdue: 0,
    dueSoon: 1,
    later: 2,
    done: 3,
  };
  
  return [...tasks].sort((a, b) => {
    const aUrgency = getUrgencyLevel(a);
    const bUrgency = getUrgencyLevel(b);
    
    if (urgencyOrder[aUrgency] !== urgencyOrder[bUrgency]) {
      return urgencyOrder[aUrgency] - urgencyOrder[bUrgency];
    }
    
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });
}

export function groupTasksByUrgency(tasks: Task[]): Record<UrgencyLevel, Task[]> {
  const groups: Record<UrgencyLevel, Task[]> = {
    overdue: [],
    dueSoon: [],
    later: [],
    done: [],
  };
  
  for (const task of tasks) {
    const urgency = getUrgencyLevel(task);
    groups[urgency].push(task);
  }
  
  for (const key of Object.keys(groups) as UrgencyLevel[]) {
    groups[key].sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  }
  
  return groups;
}

export function detectLanguage(text: string): LanguageCode | null {
  const lowerText = text.toLowerCase();
  
  const dutchWords = ["ik", "naar", "de", "het", "een", "van", "voor", "met", "op", "aan", "en", "dat", "die", "deze", "morgen", "overmorgen", "vandaag", "moet", "wil", "gaan", "bellen", "kopen"];
  const frenchWords = ["je", "le", "la", "les", "un", "une", "de", "du", "des", "pour", "avec", "sur", "dans", "ce", "cette", "demain", "aujourd'hui", "dois", "veux", "aller", "appeler", "acheter"];
  const germanWords = ["ich", "der", "die", "das", "ein", "eine", "von", "für", "mit", "auf", "an", "und", "dass", "dieser", "diese", "morgen", "heute", "muss", "will", "gehen", "anrufen", "kaufen"];
  
  const words = lowerText.split(/\s+/);
  
  let dutchCount = 0;
  let frenchCount = 0;
  let germanCount = 0;
  
  for (const word of words) {
    if (dutchWords.includes(word)) dutchCount++;
    if (frenchWords.includes(word)) frenchCount++;
    if (germanWords.includes(word)) germanCount++;
  }
  
  const threshold = Math.max(1, words.length * 0.2);
  
  if (dutchCount >= threshold && dutchCount > frenchCount && dutchCount > germanCount) return "nl";
  if (frenchCount >= threshold && frenchCount > dutchCount && frenchCount > germanCount) return "fr";
  if (germanCount >= threshold && germanCount > dutchCount && germanCount > frenchCount) return "de";
  
  return null;
}
