import type { HttpRequest, HttpResponse, IHttpClient } from "../../http/client.js";

export interface StubResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

export class StubHttpClient implements IHttpClient {
  private responses: StubResponse[] = [];
  private requests: HttpRequest[] = [];

  queueResponse(response: StubResponse): this {
    this.responses.push(response);
    return this;
  }

  getRequests(): HttpRequest[] {
    return [...this.requests];
  }

  getLastBody(): unknown {
    const last = this.requests[this.requests.length - 1];
    if (!last?.body) return undefined;
    try {
      return JSON.parse(last.body as string);
    } catch {
      return last.body;
    }
  }

  private throwOnNext: Error | null = null;

  queueThrow(error: Error): this {
    this.throwOnNext = error;
    return this;
  }

  async request<T>(req: HttpRequest): Promise<HttpResponse<T>> {
    this.requests.push(req);
    if (this.throwOnNext) {
      const err = this.throwOnNext;
      this.throwOnNext = null;
      throw err;
    }
    const next = this.responses.shift();
    if (!next) {
      throw new Error("StubHttpClient: no queued response");
    }
    return {
      status: next.status,
      headers: next.headers ?? {},
      body: next.body as T,
    };
  }
}
