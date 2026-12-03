import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, magicLink, organization, twoFactor } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { sendEmail } from "./email";
import { getEnv } from "./env";

function createAuth() {
  const env = getEnv();
  const baseUrl = env.BETTER_AUTH_URL ?? env.NEXT_PUBLIC_APP_URL;

  const socialProviders: Record<
    string,
    { clientId: string; clientSecret: string }
  > = {};

  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }

  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    socialProviders.github = {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    };
  }

  return betterAuth({
    appName: "LaunchKit",
    baseURL: baseUrl,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
        twoFactor: schema.twoFactors,
        passkey: schema.passkeys,
        organization: schema.organizations,
        member: schema.members,
        invitation: schema.invitations,
      },
    }),
    advanced: {
      database: {
        generateId: "uuid",
      },
      useSecureCookies: env.NODE_ENV === "production",
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh daily
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      async sendResetPassword({ user, url }) {
        await sendEmail({
          to: user.email,
          subject: "Reset your LaunchKit password",
          text: `Reset your password using this single-use link: ${url}`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }) {
        await sendEmail({
          to: user.email,
          subject: "Verify your LaunchKit email",
          text: `Verify your email address by visiting: ${url}`,
        });
      },
    },
    user: {
      changeEmail: {
        enabled: true,
        async sendChangeEmailConfirmation({ user, newEmail, url }) {
          await sendEmail({
            to: newEmail,
            subject: "Confirm your new LaunchKit email",
            text: `Hi ${user.name}, confirm changing your email to ${newEmail}: ${url}`,
          });
        },
      },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google", "github"],
      },
    },
    socialProviders,
    plugins: [
      twoFactor({
        issuer: "LaunchKit",
      }),
      passkey({
        rpID: new URL(baseUrl).hostname,
        rpName: "LaunchKit",
        origin: baseUrl,
      }),
      magicLink({
        async sendMagicLink({ email, url }) {
          await sendEmail({
            to: email,
            subject: "Your LaunchKit sign-in link",
            text: `Sign in to LaunchKit with this single-use link: ${url}`,
          });
        },
      }),
      admin(),
      organization({
        async sendInvitationEmail(data) {
          const inviteUrl = `${baseUrl}/invite/${data.id}`;
          await sendEmail({
            to: data.email,
            subject: `You're invited to join ${data.organization.name} on LaunchKit`,
            text: `${data.inviter.user.name} invited you to join ${data.organization.name} as ${data.role}. Accept or decline here: ${inviteUrl}`,
          });
        },
      }),
      nextCookies(),
    ],
  });
}

let cachedAuth: ReturnType<typeof createAuth> | null = null;

/**
 * Returns the singleton Better Auth server instance.
 */
export function getAuth() {
  if (!cachedAuth) {
    cachedAuth = createAuth();
  }
  return cachedAuth;
}
