import { createEvents, type DateArray, type EventAttributes } from "ics";

export interface LocalEvent {
  title: string;
  /** Ngày dạng "YYYY-MM-DD" */
  date: string;
  /** Giờ "HH:mm" */
  start: string;
  end: string;
  location?: string;
  description?: string;
}

function toDateArray(date: string, time: string): DateArray {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return [y, m, d, hh, mm];
}

/** Giờ địa phương (floating) để Google/Apple Calendar hiển thị đúng giờ Việt Nam. */
export function buildIcs(events: LocalEvent[], calName: string): string {
  const attrs: EventAttributes[] = events.map((e) => ({
    title: e.title,
    start: toDateArray(e.date, e.start),
    end: toDateArray(e.date, e.end),
    startInputType: "local",
    startOutputType: "local",
    endInputType: "local",
    endOutputType: "local",
    location: e.location,
    description: e.description,
  }));
  const { error, value } = createEvents(attrs, { calName });
  if (error || !value) {
    throw new Error(error?.message ?? "Không tạo được file lịch.");
  }
  return value;
}
