import {
  INITIAL_DEFAULT_DRAFT,
  WORKLOAD_DRAFT_SCHEMA_VERSION,
  WORKLOAD_STORAGE_KEY,
  workloadDraftSchema,
  type WorkloadDraftPayload,
} from "./workload-schema";

const listeners = new Set<() => void>();
let cachedDraft: WorkloadDraftPayload | null = null;
let storageBound = false;

function readFromLocalStorage(): WorkloadDraftPayload {
  if (typeof window === "undefined") {
    return INITIAL_DEFAULT_DRAFT;
  }
  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (!raw) return INITIAL_DEFAULT_DRAFT;
    const parsedJson: unknown = JSON.parse(raw);
    const parsed = workloadDraftSchema.safeParse(parsedJson);
    if (parsed.success) {
      return parsed.data;
    }
    return INITIAL_DEFAULT_DRAFT;
  } catch {
    return INITIAL_DEFAULT_DRAFT;
  }
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key !== WORKLOAD_STORAGE_KEY && event.key !== null) return;
  cachedDraft = readFromLocalStorage();
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeWorkloadDraft(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined" && !storageBound) {
    window.addEventListener("storage", handleStorageEvent);
    storageBound = true;
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined" && storageBound) {
      window.removeEventListener("storage", handleStorageEvent);
      storageBound = false;
    }
  };
}

export function getWorkloadDraftSnapshot(): WorkloadDraftPayload {
  if (typeof window === "undefined") {
    return INITIAL_DEFAULT_DRAFT;
  }
  if (cachedDraft === null) {
    cachedDraft = readFromLocalStorage();
  }
  return cachedDraft;
}

export function getWorkloadDraftServerSnapshot(): WorkloadDraftPayload {
  return INITIAL_DEFAULT_DRAFT;
}

export function saveWorkloadDraft(nextDraft: WorkloadDraftPayload): void {
  const sanitized = workloadDraftSchema.safeParse({
    schemaVersion: WORKLOAD_DRAFT_SCHEMA_VERSION,
    lines: nextDraft.lines,
  });

  const payload = sanitized.success ? sanitized.data : INITIAL_DEFAULT_DRAFT;
  cachedDraft = payload;

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private-browsing errors cleanly
    }
  }

  for (const listener of listeners) {
    listener();
  }
}

export function resetWorkloadDraft(): void {
  saveWorkloadDraft(INITIAL_DEFAULT_DRAFT);
}
