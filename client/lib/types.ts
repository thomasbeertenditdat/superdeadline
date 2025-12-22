export type DueSource = "explicit" | "inferred" | "default";
export type TaskStatus = "active" | "done";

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
  nextReminderAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  content: string;
  role: "user" | "assistant";
  timestamp: string;
}

export interface UserSettings {
  checkInTime: string;
}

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

export function formatDueDate(dueAt: string): string {
  const now = new Date();
  const dueDate = new Date(dueAt);
  const diffMs = dueDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    if (absDays === 1) return "1 day overdue";
    return `${absDays} days overdue`;
  }
  if (diffDays === 0) return "Due today";
  if (diffDays === 1) return "Due tomorrow";
  if (diffDays <= 7) return `Due in ${diffDays} days`;
  
  return `Due ${dueDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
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
