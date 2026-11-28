/**
 * Strict TypeScript Frontend SDK mirroring FastAPI Pydantic v2 OpenAPI Schemas
 * Compiled in CI with `tsc --strict --noEmit`.
 */

export type TaskMode = "FAST_INDEX" | "DEEP_RECONCILE" | "WEBHOOK_SYNC";
export type TaskStatus = "COMPLETED" | "CACHED_IDEMPOTENT";

export interface TaskCreateRequest {
  readonly workspace_slug: string;
  readonly mode: TaskMode;
  readonly payload_items: readonly string[];
  readonly idempotency_key: string;
}

export interface TaskRecord {
  readonly task_id: string;
  readonly workspace_slug: string;
  readonly mode: TaskMode;
  readonly item_count: number;
  readonly content_sha256: string;
  readonly status: TaskStatus;
  readonly created_at: number;
}

export type ApiResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly status: number; readonly error: string };

export class PulseFastApiClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.apiKey = apiKey;
  }

  async createTask(req: TaskCreateRequest, timeoutMs = 8000): Promise<ApiResult<TaskRecord>> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);

    try {
      const res = await fetch(`${this.baseUrl}/api/v1/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": this.apiKey,
        },
        body: JSON.stringify(req),
        signal: ctrl.signal,
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
        return { ok: false, status: res.status, error: errBody.detail ?? `HTTP ${res.status}` };
      }

      const data = (await res.json()) as TaskRecord;
      return { ok: true, data };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error";
      return { ok: false, status: 0, error: msg };
    } finally {
      clearTimeout(timer);
    }
  }
}
