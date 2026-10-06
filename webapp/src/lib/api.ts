/** Backend base URL: fleet launcher injects VITE_API_TARGET, dev default is 11172. */
const envTarget =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_TARGET ??
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE;

export const API_BASE = (envTarget ?? "http://127.0.0.1:11172").replace(/\/$/, "");

async function parseJsonSafe(resp: Response): Promise<Record<string, unknown>> {
  try {
    return (await resp.json()) as Record<string, unknown>;
  } catch {
    return { success: false, message: `Backend HTTP ${resp.status}` };
  }
}

export async function apiGet(path: string): Promise<Record<string, unknown>> {
  try {
    const resp = await fetch(`${API_BASE}${path}`);
    return await parseJsonSafe(resp);
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : String(err) };
  }
}

export async function apiPost(
  path: string,
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  try {
    const resp = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return await parseJsonSafe(resp);
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : String(err) };
  }
}
