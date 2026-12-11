export type Task = {
  title: string;
  dueDate?: string;
  tags: string[];
};

export const STORAGE_KEY = "ta-da.tasks";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function dueDateParts(value: string): [number, number, number] | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return [year, month, day];
}

export function isDueDate(value: unknown): value is string {
  return typeof value === "string" && dueDateParts(value) !== null;
}

// A due date is a calendar day with no time, so it is shown in UTC to keep the same day in every time zone.
export function formatDueDate(value: string): string {
  const parts = dueDateParts(value);
  if (!parts) return value;
  const [year, month, day] = parts;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
}

export function parseTags(text: string): string[] {
  const tags = text
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");
  return [...new Set(tags)];
}

export function createTask(title: string, dueDate: string, tagsText: string): Task | null {
  const trimmedTitle = title.trim();
  if (trimmedTitle === "") return null;
  const task: Task = { title: trimmedTitle, tags: parseTags(tagsText) };
  if (isDueDate(dueDate)) task.dueDate = dueDate;
  return task;
}

function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const { title, dueDate, tags } = value as Record<string, unknown>;
  return (
    typeof title === "string" &&
    title.trim() !== "" &&
    (dueDate === undefined || isDueDate(dueDate)) &&
    Array.isArray(tags) &&
    tags.every((tag) => typeof tag === "string")
  );
}

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// Missing or unreadable data loads as an empty list, so the app still opens.
export function loadTasks(storage: Storage | null = browserStorage()): Task[] {
  try {
    const stored = storage?.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter(isTask) : [];
  } catch {
    return [];
  }
}

export function saveTasks(tasks: Task[], storage: Storage | null = browserStorage()): void {
  storage?.setItem(STORAGE_KEY, JSON.stringify(tasks));
}
