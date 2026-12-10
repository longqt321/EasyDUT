import { z } from "zod";
import { storedExamsSchema } from "@/lib/tools/exam-schedule/exams";

export const STORAGE_KEYS = {
  schedule: "easydut:schedule:v1",
  gpa: "easydut:gpa:v1",
  exams: "easydut:exams:v1",
} as const;

export const STORAGE_CHANGE_EVENT = "easydut:storage-changed";

const scheduleSchema = z.looseObject({ courses: z.array(z.unknown()) });
const gpaSchema = z.looseObject({ subjects: z.array(z.unknown()) });

const backupSchema = z.object({
  app: z.literal("easy-dut"),
  version: z.literal(1),
  exportedAt: z.string(),
  data: z.object({
    schedule: scheduleSchema.nullish(),
    gpa: gpaSchema.nullish(),
    exams: storedExamsSchema.nullish(),
  }),
});

export type BackupPayload = z.infer<typeof backupSchema>;

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function readStorage<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): boolean {
  if (!isBrowser()) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(STORAGE_CHANGE_EVENT, { detail: { key } }));
    return true;
  } catch {
    return false;
  }
}

export function removeStorage(key: string): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(key);
    window.dispatchEvent(new CustomEvent(STORAGE_CHANGE_EVENT, { detail: { key } }));
  } catch {
    // ignore storage errors
  }
}

export function createBackupPayload(): BackupPayload {
  return {
    app: "easy-dut",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      schedule: readStorage<BackupPayload["data"]["schedule"]>(STORAGE_KEYS.schedule, null),
      gpa: readStorage<BackupPayload["data"]["gpa"]>(STORAGE_KEYS.gpa, null),
      exams: readStorage<BackupPayload["data"]["exams"]>(STORAGE_KEYS.exams, null),
    },
  };
}

export function restoreBackupPayload(rawJson: string): {
  ok: boolean;
  restored: string[];
  error?: string;
} {
  try {
    const result = backupSchema.safeParse(JSON.parse(rawJson));
    if (!result.success) {
      return {
        ok: false,
        restored: [],
        error: "File không đúng định dạng sao lưu của Easy DUT.",
      };
    }
    const parsed = result.data;

    const restored: string[] = [];
    if (parsed.data.schedule !== undefined && parsed.data.schedule !== null) {
      writeStorage(STORAGE_KEYS.schedule, parsed.data.schedule);
      restored.push("Thời khóa biểu");
    }
    if (parsed.data.gpa !== undefined && parsed.data.gpa !== null) {
      writeStorage(STORAGE_KEYS.gpa, parsed.data.gpa);
      restored.push("Bảng điểm GPA");
    }

    if (parsed.data.exams !== undefined && parsed.data.exams !== null) {
      writeStorage(STORAGE_KEYS.exams, parsed.data.exams);
      restored.push("Lịch thi");
    }

    if (restored.length === 0) {
      return {
        ok: false,
        restored: [],
        error: "File sao lưu không chứa dữ liệu nào để khôi phục.",
      };
    }

    return { ok: true, restored };
  } catch {
    return {
      ok: false,
      restored: [],
      error: "Không thể đọc file JSON. Vui lòng kiểm tra lại file sao lưu.",
    };
  }
}
