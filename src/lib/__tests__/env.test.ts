import { describe, expect, it } from "vitest";
import { parseEnv } from "../env";

describe("parseEnv", () => {
  it("parses valid environment variables with defaults", () => {
    const env = parseEnv({
      NODE_ENV: "development",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5434/launchkit",
      BETTER_AUTH_SECRET: "test-secret-with-at-least-32-characters-long",
    });

    expect(env.NODE_ENV).toBe("development");
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(env.LOG_LEVEL).toBe("info");
  });

  it("throws a clear error when required variables are missing", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "test",
      })
    ).toThrow(
      /Invalid or missing environment variables:[\s\S]*NEXT_PUBLIC_APP_URL[\s\S]*DATABASE_URL[\s\S]*BETTER_AUTH_SECRET/
    );
  });

  it("throws when NEXT_PUBLIC_APP_URL is not a valid URL", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "test",
        NEXT_PUBLIC_APP_URL: "not-a-url",
        DATABASE_URL: "postgresql://localhost:5434/db",
        BETTER_AUTH_SECRET: "test-secret-with-at-least-32-characters-long",
      })
    ).toThrow(/NEXT_PUBLIC_APP_URL/);
  });
});
