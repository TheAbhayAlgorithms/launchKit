import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";

const ALLOWED_REDIRECT_PREFIXES = ["/app", "/onboarding", "/admin", "/invite"];

/**
 * Validates that a post-auth redirect target is a relative path on an allow-listed prefix.
 * Prevents open-redirect vulnerabilities.
 */
export function getSafeRedirectUrl(
  rawTarget: string | null | undefined,
  fallback = "/app"
): string {
  if (!rawTarget) {
    return fallback;
  }

  // Must start with a single slash and not protocol-relative "//" or contain backslashes
  if (
    !rawTarget.startsWith("/") ||
    rawTarget.startsWith("//") ||
    rawTarget.includes("\\")
  ) {
    return fallback;
  }

  const isAllowed =
    rawTarget === "/" ||
    ALLOWED_REDIRECT_PREFIXES.some(
      (prefix) =>
        rawTarget === prefix ||
        rawTarget.startsWith(`${prefix}/`) ||
        rawTarget.startsWith(`${prefix}?`)
    );

  return isAllowed ? rawTarget : fallback;
}

/**
 * Server-side guard returning the authenticated session and user.
 * Redirects to /sign-in if no valid session exists.
 */
export async function requireUser() {
  const reqHeaders = await headers();
  const auth = getAuth();
  const session = await auth.api.getSession({
    headers: reqHeaders,
  });

  if (!session?.user || !session?.session) {
    redirect("/sign-in");
  }

  if (session.user.banned) {
    redirect("/sign-in?error=account_suspended");
  }

  return session;
}

/**
 * Server-side guard requiring an authenticated user with a verified email address.
 * Redirects to /verify if the email is not verified.
 */
export async function requireVerifiedUser() {
  const session = await requireUser();

  if (!session.user.emailVerified) {
    redirect("/verify");
  }

  return session;
}
