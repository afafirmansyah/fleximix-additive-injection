import { invoke as tauriInvoke } from "@tauri-apps/api/core";

export interface IpcError {
  code: string;
  message: string;
  details?: unknown;
}

export async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  return tauriInvoke<T>(cmd, args);
}
