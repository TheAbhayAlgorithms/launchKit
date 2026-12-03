import { describe, expect, it, vi } from "vitest";
import { logger, redactSensitive } from "../logger";

describe("redactSensitive", () => {
  it("redacts sensitive keys recursively", () => {
    const input = {
      userId: "user_123",
      password: "super-secret-password",
      nested: {
        apiKey: "sk_test_123",
        authorization: "Bearer abc",
        safeField: "ok",
      },
    };

    const result = redactSensitive(input) as Record<string, unknown>;
    expect(result.userId).toBe("user_123");
    expect(result.password).toBe("[REDACTED]");
    expect((result.nested as Record<string, unknown>).apiKey).toBe(
      "[REDACTED]"
    );
    expect((result.nested as Record<string, unknown>).authorization).toBe(
      "[REDACTED]"
    );
    expect((result.nested as Record<string, unknown>).safeField).toBe("ok");
  });

  it("emits structured JSON logs without leaking secrets", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logger.info("user signed in", { email: "a@b.com", token: "secret-token" });

    expect(spy).toHaveBeenCalledOnce();
    const logged = spy.mock.calls[0]?.[0] as string;
    expect(logged).toContain('"level":"info"');
    expect(logged).toContain('"message":"user signed in"');
    expect(logged).not.toContain("secret-token");
    expect(logged).toContain("[REDACTED]");

    spy.mockRestore();
  });
});
