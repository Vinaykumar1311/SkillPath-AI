export const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8004";

async function parseError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data.detail === "string") return data.detail;
    return JSON.stringify(data.detail ?? data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}/api${path}`, options);
  if (!response.ok) throw new Error(await parseError(response));
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function jsonRequest(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export type StreamHandlers = {
  onMeta?: (data: { conversation_id: number; thread_id: string }) => void;
  onToken?: (token: string) => void;
  onDone?: (data: { conversation_id: number; answer: string; citations: string[]; jobs: unknown[] }) => void;
  onError?: (message: string) => void;
};

export async function streamChat(payload: unknown, handlers: StreamHandlers): Promise<void> {
  const response = await fetch(`${API_BASE}/api/chat/stream`, jsonRequest("POST", payload));
  if (!response.ok || !response.body) throw new Error(await parseError(response));
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const handleBlock = (block: string) => {
    let event = "message";
    let data = "";
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) data += line.slice(5).trim();
    }
    if (!data) return;
    try {
      const parsed = JSON.parse(data);
      if (event === "meta") handlers.onMeta?.(parsed);
      else if (event === "token") handlers.onToken?.(parsed.token ?? "");
      else if (event === "done") handlers.onDone?.(parsed);
      else if (event === "error") handlers.onError?.(parsed.message ?? "The request failed.");
    } catch {
      // Ignore malformed SSE data.
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) handleBlock(block);
  }
  if (buffer.trim()) handleBlock(buffer);
}
