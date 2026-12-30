import { createClient } from "@/lib/supabase/client";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function getAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = options;
  const reqHeaders: Record<string, string> = {
    ...(rest.body && !(rest.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  if (auth) {
    const token = await getAccessToken();
    if (token) {
      reqHeaders["Authorization"] = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: reqHeaders,
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (typeof errBody.detail === "string") {
        detail = errBody.detail;
      } else if (Array.isArray(errBody.detail) && errBody.detail[0]?.msg) {
        detail = errBody.detail.map((e: { msg: string }) => e.msg).join("; ");
      }
    } catch {
      // ignore non-JSON error
    }
    throw new ApiError(detail, res.status);
  }

  if (res.status === 204) return undefined as T;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("text/csv")) {
    return (await res.text()) as unknown as T;
  }
  return (await res.json()) as T;
}

export function validateUploadFile(
  file: File,
  kind: "residence-media" | "student-docs"
): string | null {
  const maxBytes = kind === "residence-media" ? 10 * 1024 * 1024 : 15 * 1024 * 1024;
  const maxLabel = kind === "residence-media" ? "10 MB" : "15 MB";
  const allowedExts =
    kind === "residence-media"
      ? ["jpg", "jpeg", "png", "webp"]
      : ["pdf", "jpg", "jpeg", "png", "webp"];

  const ext = file.name.includes(".") ? file.name.split(".").pop()?.toLowerCase() || "" : "";
  if (!allowedExts.includes(ext)) {
    return `Unsupported file type (.${ext || "unknown"}). Allowed: ${allowedExts.join(", ").toUpperCase()}.`;
  }
  if (file.size > maxBytes) {
    return `File exceeds the ${maxLabel} limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`;
  }
  return null;
}

export function uploadDirectToSignedUrl(
  signedUrl: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.timeout = 90_000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Storage upload failed (HTTP ${xhr.status}). Please retry.`));
      }
    };

    xhr.onerror = () => reject(new Error("Network error while uploading file. Check connection and retry."));
    xhr.ontimeout = () => reject(new Error("Upload timed out. Please try a smaller file or retry."));
    xhr.send(file);
  });
}

export { API_BASE };
