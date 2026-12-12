// JSON responses, API errors and request checks shared by every route.
import type { ApiError, ErrorCode } from "@/lib/types";

/** Thrown inside a handler to answer with an ApiError body. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: ErrorCode;

  constructor(status: number, code: ErrorCode, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
}

export function badRequest(message: string): HttpError {
  return new HttpError(400, "bad_request", message);
}

export function json<T>(body: T, status = 200, headers?: Record<string, string>): Response {
  return Response.json(body, { status, headers });
}

export function apiError(status: number, code: ErrorCode, message: string): Response {
  const body: ApiError = { error: { code, message } };
  return Response.json(body, { status });
}

/**
 * Runs a handler body. An HttpError becomes its ApiError response; any other exception
 * becomes 500 `internal`, with the stack logged to stdout.
 */
export async function handle(fn: () => Promise<Response> | Response): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return apiError(e.status, e.code, e.message);
    console.log(e instanceof Error && e.stack ? e.stack : `Unexpected error: ${String(e)}`);
    return apiError(500, "internal", "Internal server error");
  }
}

/** Largest request body read, in characters. A 200,000-character sheet fits with room for JSON escapes. */
export const MAX_BODY_CHARS = 4_000_000;

/**
 * Reads the body as JSON. Bad JSON gives 400 `bad_request`. With `allowEmpty`, an empty body reads as {}.
 */
export async function readJson(req: Request, opts: { allowEmpty?: boolean } = {}): Promise<unknown> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_CHARS) throw new HttpError(413, "too_large", "The request body is too large");
  let text: string;
  try {
    text = await req.text();
  } catch {
    throw badRequest("Could not read the request body");
  }
  if (text.length > MAX_BODY_CHARS) throw new HttpError(413, "too_large", "The request body is too large");
  if (text.trim() === "") {
    if (opts.allowEmpty) return {};
    throw badRequest("The request body is empty");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw badRequest("The request body is not valid JSON");
  }
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Reads the body and checks that it is a JSON object. */
export async function readJsonObject(
  req: Request,
  opts: { allowEmpty?: boolean } = {},
): Promise<Record<string, unknown>> {
  const body = await readJson(req, opts);
  if (!isRecord(body)) throw badRequest("The request body must be a JSON object");
  return body;
}

export const WORKSPACE_ID_PATTERN = /^w_[a-z0-9]{12}$/;

/** A workspace id that does not match the id pattern is answered like a missing workspace. */
export function checkWorkspaceId(id: string): void {
  if (!WORKSPACE_ID_PATTERN.test(id)) {
    throw new HttpError(404, "workspace_not_found", `No workspace ${id}`);
  }
}
