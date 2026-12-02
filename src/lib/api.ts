export class ApiError extends Error {
  status: number;
  details?: unknown;
  code?: string;

  constructor(message: string, status: number, details?: unknown, code?: string) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export async function apiRequest<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const isFormData = options?.body instanceof FormData;
  const headers: HeadersInit = isFormData
    ? { ...(options?.headers ?? {}) }
    : {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let payload: { error?: string; details?: unknown; code?: string } = {};
    try {
      payload = await response.json();
    } catch {
      payload = { error: response.statusText || "Request failed" };
    }
    throw new ApiError(
      payload.error || "Request failed",
      response.status,
      payload.details,
      payload.code
    );
  }

  return response.json() as Promise<T>;
}

export async function downloadFileFromApi(
  url: string,
  fallbackFilename: string
): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    let message = "Download failed";
    try {
      const data = await response.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
