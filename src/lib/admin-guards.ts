import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getAuth } from "./auth";

export class AdminNotFoundError extends Error {
  readonly status = 404;

  constructor() {
    super("Not found");
    this.name = "AdminNotFoundError";
  }
}

/**
 * Verifies the caller is an authenticated platform admin with 2FA enabled.
 * In page/layout context, triggers Next.js notFound() (404) for any non-admin.
 * In action/test context (`throwError = true`), throws AdminNotFoundError (status 404).
 */
export async function requirePlatformAdmin(options?: { throwError?: boolean }) {
  const reqHeaders = await headers();
  const auth = getAuth();
  const session = await auth.api.getSession({
    headers: reqHeaders,
  });

  const isValidAdmin =
    Boolean(session?.user) &&
    Boolean(session?.session) &&
    session!.user.role === "admin" &&
    Boolean(session!.user.twoFactorEnabled) &&
    !session!.user.banned;

  if (!isValidAdmin) {
    if (options?.throwError) {
      throw new AdminNotFoundError();
    }
    notFound();
  }

  return session!;
}
