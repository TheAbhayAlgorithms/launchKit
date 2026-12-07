import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, magicLink, organization, twoFactor } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { writeAudit } from "./audit";
import { sendEmail, sendTemplateEmail } from "./email";
import { getEnv } from "./env";

function createAuth() {
  const env = getEnv();
  const baseUrl = env.BETTER_AUTH_URL ?? env.NEXT_PUBLIC_APP_URL;
  const trustedOrigins = Array.from(
    new Set([
      baseUrl,
      env.NEXT_PUBLIC_APP_URL,
      ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ])
  );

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
    trustedOrigins,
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
        await sendTemplateEmail(user.email, {
          template: "reset",
          props: { name: user.name, url },
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }) {
        await sendTemplateEmail(user.email, {
          template: "verify",
          props: { name: user.name, url },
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
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await writeAudit({
              actorId: user.id,
              action: "auth.user_signed_up",
              targetType: "user",
              targetId: user.id,
            });
          },
        },
      },
      session: {
        create: {
          after: async (session) => {
            await writeAudit({
              organizationId:
                (session as { activeOrganizationId?: string | null })
                  .activeOrganizationId ?? null,
              actorId: session.userId,
              action: "auth.session_created",
              targetType: "session",
              targetId: session.id,
            });
          },
        },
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
          await sendTemplateEmail(email, {
            template: "magic-link",
            props: { url },
          });
        },
      }),
      admin(),
      organization({
        async sendInvitationEmail(data) {
          const inviteUrl = `${baseUrl}/invite/${data.id}`;
          await sendTemplateEmail(data.email, {
            template: "invite",
            props: {
              inviterName: data.inviter.user.name,
              organizationName: data.organization.name,
              role: data.role,
              url: inviteUrl,
            },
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
