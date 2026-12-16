"use client";

import { useSyncExternalStore } from "react";
import { initialWorkspace, parseWorkspace, type Workspace } from "@/domain/operations";

export type WorkspaceMutation = (
  update: (workspace: Workspace) => Workspace | null,
  success: string,
  feedback?: { invalid: string; onError: (message: string) => void },
) => boolean;

const storageKey = "operations-desk:workspace:v1";
const guideKey = "operations-desk:guide:v1";
const listeners = new Set<() => void>();
type Snapshot = { workspace: Workspace; warning: string | null };
const initial: Snapshot = { workspace: initialWorkspace, warning: null };
const unavailable: Snapshot = { workspace: initialWorkspace, warning: "保存領域を利用できません。ブラウザの保存設定を確認してください。" };
let latestRaw: string | null | undefined;
let cached = initial;

function read(): Snapshot {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === latestRaw) return cached;
    latestRaw = raw;
    if (raw === null) return (cached = initial);
    const workspace = parseWorkspace(raw);
    return (cached = workspace
      ? { workspace, warning: null }
      : { workspace: initialWorkspace, warning: "保存データを読み込めません。デモデータの初期化から再開できます。" });
  } catch {
    return unavailable;
  }
}

const emit = () => listeners.forEach(listener => listener());
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useDeskStore() {
  return useSyncExternalStore(subscribe, read, () => initial);
}

export function writeWorkspace(update: (workspace: Workspace) => Workspace | null, failure?: string): string | null {
  const current = read();
  if (current.warning) return current.warning;
  const workspace = update(current.workspace);
  if (!workspace) return failure ?? "変更を記録できません。入力内容と現在の状況を確認してください。";
  const raw = JSON.stringify(workspace);
  const validated = parseWorkspace(raw);
  if (!validated) return "保存できる件数、または入力値の上限に達しました。";
  try {
    localStorage.setItem(storageKey, raw);
    latestRaw = raw;
    cached = { workspace: validated, warning: null };
    emit();
    return null;
  } catch {
    return "記録できませんでした。ブラウザの保存設定や空き容量を確認してください。";
  }
}

export function resetWorkspace(): string | null {
  try {
    localStorage.removeItem(storageKey);
    localStorage.removeItem(guideKey);
    emit();
    return null;
  } catch {
    return "初期化できませんでした。ブラウザの保存設定を確認してください。";
  }
}
