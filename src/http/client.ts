export interface HttpResponse<T = unknown> {
  status: number;
  headers: Record<string, string>;
  body: T;
}

export interface HttpRequest {
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  url: string;
  headers?: Record<string, string>;
  body?: string | undefined;
  timeoutMs?: number;
}

export interface IHttpClient {
  request<T>(req: HttpRequest): Promise<HttpResponse<T>>;
}

export class NodeHttpClient implements IHttpClient {
  constructor(private defaultTimeoutMs: number = 30_000) {}

  async request<T>(req: HttpRequest): Promise<HttpResponse<T>> {
    const timeoutMs = req.timeoutMs ?? this.defaultTimeoutMs;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(req.url, {
        method: req.method,
        headers: {
          "Content-Type": "application/json",
          ...req.headers,
        },
        body: req.body,
        signal: controller.signal,
      });

      const headers: Record<string, string> = {};
      response.headers.forEach((v, k) => {
        headers[k] = v;
      });

      let body: T;
      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        const text = await response.text();
        try {
          body = text ? (JSON.parse(text) as T) : ({} as T);
        } catch {
          body = text as unknown as T;
        }
      } else {
        body = (await response.text()) as unknown as T;
      }

      clearTimeout(timeoutId);
      return { status: response.status, headers, body };
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof Error) {
        if (err.name === "AbortError") throw err;
        throw err;
      }
      throw err;
    }
  }
}
