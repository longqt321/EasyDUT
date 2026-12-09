export const STORAGE_KEYS = {
  schedule: "easydut:schedule:v1",
  gpa: "easydut:gpa:v1",
} as const;

export const STORAGE_CHANGE_EVENT = "easydut:storage-changed";

export interface BackupPayload {
  app: "easy-dut";
  version: 1;
  exportedAt: string;
  data: {
    schedule: unknown | null;
    gpa: unknown | null;
  };
}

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
      schedule: readStorage<unknown | null>(STORAGE_KEYS.schedule, null),
      gpa: readStorage<unknown | null>(STORAGE_KEYS.gpa, null),
    },
  };
}

export function restoreBackupPayload(rawJson: string): {
  ok: boolean;
  restored: string[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<BackupPayload>;
    if (parsed.app !== "easy-dut" || !parsed.data || typeof parsed.data !== "object") {
      return {
        ok: false,
        restored: [],
        error: "File không đúng định dạng sao lưu của Easy DUT.",
      };
    }

    const restored: string[] = [];
    if (parsed.data.schedule !== undefined && parsed.data.schedule !== null) {
      writeStorage(STORAGE_KEYS.schedule, parsed.data.schedule);
      restored.push("Thời khóa biểu");
    }
    if (parsed.data.gpa !== undefined && parsed.data.gpa !== null) {
      writeStorage(STORAGE_KEYS.gpa, parsed.data.gpa);
      restored.push("Bảng điểm GPA");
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
