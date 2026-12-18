import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getWorkloadDraftServerSnapshot,
  getWorkloadDraftSnapshot,
  resetWorkloadDraft,
  saveWorkloadDraft,
  subscribeWorkloadDraft,
} from "./workload-draft-store";
import {
  EXAMPLE_WORKLOAD_DRAFT,
  INITIAL_DEFAULT_DRAFT,
  WORKLOAD_DRAFT_SCHEMA_VERSION,
  WORKLOAD_STORAGE_KEY,
} from "./workload-schema";

function createWindowMock() {
  const storage = new Map<string, string>();
  const eventListeners = new Map<string, Set<(event: StorageEvent) => void>>();

  const mockWindow = {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
    },
    addEventListener: (
      type: string,
      listener: (event: StorageEvent) => void,
    ) => {
      let set = eventListeners.get(type);
      if (!set) {
        set = new Set();
        eventListeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener: (
      type: string,
      listener: (event: StorageEvent) => void,
    ) => {
      eventListeners.get(type)?.delete(listener);
    },
  };

  return { mockWindow, storage };
}

describe("workload-draft-store", () => {
  beforeEach(() => {
    const { mockWindow } = createWindowMock();
    vi.stubGlobal("window", mockWindow);
  });

  afterEach(() => {
    // Ensure any module-level cache is cleared via a subscribe/unsubscribe cycle
    const unsub = subscribeWorkloadDraft(() => {});
    unsub();
    vi.unstubAllGlobals();
  });

  it("persists drafts round-trip to localStorage and returns stable SSR/client snapshots", () => {
    expect(getWorkloadDraftServerSnapshot()).toBe(INITIAL_DEFAULT_DRAFT);

    const listener = vi.fn();
    const unsubscribe = subscribeWorkloadDraft(listener);

    expect(getWorkloadDraftSnapshot()).toBe(INITIAL_DEFAULT_DRAFT);

    saveWorkloadDraft(EXAMPLE_WORKLOAD_DRAFT);
    expect(listener).toHaveBeenCalledTimes(1);

    const firstRead = getWorkloadDraftSnapshot();
    const secondRead = getWorkloadDraftSnapshot();
    expect(firstRead).toBe(secondRead);
    expect(firstRead.lines).toHaveLength(EXAMPLE_WORKLOAD_DRAFT.lines.length);

    const rawStored = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    expect(rawStored).not.toBeNull();
    expect(JSON.parse(rawStored!)).toEqual(EXAMPLE_WORKLOAD_DRAFT);

    resetWorkloadDraft();
    expect(getWorkloadDraftSnapshot().lines).toHaveLength(1);
    unsubscribe();
  });

  it("clears cachedDraft when the last subscriber unmounts so external localStorage edits are picked up on remount", () => {
    const unsubscribe = subscribeWorkloadDraft(() => {});
    saveWorkloadDraft(EXAMPLE_WORKLOAD_DRAFT);
    expect(getWorkloadDraftSnapshot().lines).toHaveLength(3);

    // Last subscriber unmounts -> cachedDraft must reset to null
    unsubscribe();

    // Mutate localStorage externally while unmounted
    const updatedDraft = {
      schemaVersion: WORKLOAD_DRAFT_SCHEMA_VERSION,
      lines: [EXAMPLE_WORKLOAD_DRAFT.lines[0]!],
    };
    window.localStorage.setItem(
      WORKLOAD_STORAGE_KEY,
      JSON.stringify(updatedDraft),
    );

    const remountUnsub = subscribeWorkloadDraft(() => {});
    const remountSnapshot = getWorkloadDraftSnapshot();
    expect(remountSnapshot.lines).toHaveLength(1);
    expect(remountSnapshot.lines[0]?.id).toBe(
      EXAMPLE_WORKLOAD_DRAFT.lines[0]?.id,
    );
    remountUnsub();
  });

  it("preserves existing lines and strips PII when saving an oversized numeric field instead of resetting to INITIAL_DEFAULT_DRAFT", () => {
    const unsubscribe = subscribeWorkloadDraft(() => {});

    const oversizedShare = `33.${"3".repeat(250)}`;
    const draftWithOversizedField = {
      schemaVersion: WORKLOAD_DRAFT_SCHEMA_VERSION,
      email: "leak@example.com",
      lines: [
        EXAMPLE_WORKLOAD_DRAFT.lines[0]!,
        {
          ...EXAMPLE_WORKLOAD_DRAFT.lines[1]!,
          repeatedPrefixShare: oversizedShare,
        },
        EXAMPLE_WORKLOAD_DRAFT.lines[2]!,
      ],
    };

    saveWorkloadDraft(
      draftWithOversizedField as unknown as typeof EXAMPLE_WORKLOAD_DRAFT,
    );

    const saved = getWorkloadDraftSnapshot();
    expect(saved.lines).toHaveLength(3);
    expect(saved.lines[0]?.id).toBe(EXAMPLE_WORKLOAD_DRAFT.lines[0]?.id);
    expect(saved.lines[1]?.id).toBe(EXAMPLE_WORKLOAD_DRAFT.lines[1]?.id);
    expect(saved.lines[2]?.id).toBe(EXAMPLE_WORKLOAD_DRAFT.lines[2]?.id);
    expect(saved.lines[1]?.repeatedPrefixShare.startsWith("33.333")).toBe(true);
    expect(JSON.stringify(saved)).not.toContain("leak@example.com");

    unsubscribe();
  });
});
