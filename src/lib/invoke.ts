import { invoke as tauriInvoke } from "@tauri-apps/api/core";

export interface IpcError {
  code: string;
  message: string;
  details?: unknown;
}

export async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await tauriInvoke<T>(cmd, args);
  } catch (e: unknown) {
    // Tauri serialises AppError as { code, message } — re-throw as an Error
    // so callers can read .message and .code uniformly.
    if (e && typeof e === "object" && "message" in e) {
      const err = e as { code?: string; message: string };
      const out = new Error(err.message) as Error & { code?: string };
      out.code = err.code;
      throw out;
    }
    if (typeof e === "string") throw new Error(e);
    throw e;
  }
}
