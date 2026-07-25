export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      if (typeof body?.error === "string") message = body.error;
      else if (body?.error) message = JSON.stringify(body.error);
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  get<T>(url: string): Promise<T> {
    return fetch(url, { cache: "no-store" }).then((res) => handle<T>(res));
  },
  post<T>(url: string, body: unknown): Promise<T> {
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((res) => handle<T>(res));
  },
  patch<T>(url: string, body: unknown): Promise<T> {
    return fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((res) => handle<T>(res));
  },
  delete<T>(url: string): Promise<T> {
    return fetch(url, { method: "DELETE" }).then((res) => handle<T>(res));
  },
};
