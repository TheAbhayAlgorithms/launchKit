import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const RATE_LIMITED_PATHS: Record<
  string,
  { maxRequests: number; windowMs: number }
> = {
  "/api/auth/sign-in/email": { maxRequests: 10, windowMs: 60_000 },
  "/api/auth/sign-up/email": { maxRequests: 5, windowMs: 60_000 },
  "/api/auth/forget-password": { maxRequests: 5, windowMs: 60_000 },
  "/api/auth/request-password-reset": { maxRequests: 5, windowMs: 60_000 },
  "/api/auth/sign-in/magic-link": { maxRequests: 5, windowMs: 60_000 },
};

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() ?? "unknown";
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

export async function GET(req: NextRequest) {
  const handler = toNextJsHandler(getAuth());
  return handler.GET(req);
}

export async function POST(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const limitConfig = RATE_LIMITED_PATHS[pathname];

  if (limitConfig) {
    const ip = getClientIp(req);
    const result = await checkRateLimit(`auth:${pathname}:${ip}`, limitConfig);

    if (!result.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many requests. Please try again shortly.",
          },
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(
                1,
                Math.ceil((result.resetAt.getTime() - Date.now()) / 1000)
              )
            ),
          },
        }
      );
    }
  }

  const handler = toNextJsHandler(getAuth());
  return handler.POST(req);
}
