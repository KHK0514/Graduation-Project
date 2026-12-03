import { API_TIMEOUT_MS, API_URL, DEMO_USER_ID } from '@/config';

/** NETWORK = 서버에 닿지 못함(읽기 전용 표시), 그 밖은 서버가 돌려준 code */
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status?: number,
  ) {
    super(message);
  }
  get isNetwork() {
    return this.code === 'NETWORK' || this.code === 'TIMEOUT';
  }
}

export async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-User-Id': DEMO_USER_ID },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    if (!res.ok) {
      throw new ApiError(data.code ?? `HTTP_${res.status}`, data.message ?? '요청에 실패했습니다.', res.status);
    }
    return data as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (controller.signal.aborted) throw new ApiError('TIMEOUT', '서버 응답이 늦어요.');
    throw new ApiError('NETWORK', '서버에 연결할 수 없어요.');
  } finally {
    clearTimeout(timer);
  }
}

/** 요청마다 고유 ID (재전송 시 같은 ID를 써서 중복 정산을 막는다) */
export function newRequestId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
