import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins/email-otp";
import type { createAuthConfig } from "../../../auth.config";
import type { DatabaseService } from "../../db";
import {
    accountTable,
    sessionTable,
    userTable,
    verificationTable,
} from "../../db/schema";
import { tryCatchAsync } from "../../lib/try-catch";
import type { EmailService } from "../../lib/resend-email";
import { createCodeEmail } from "./code-email";

export type AuthService = ReturnType<typeof createAuthService>;

export function createAuthService(
    db: DatabaseService,
    email: EmailService,
    config: ReturnType<typeof createAuthConfig>,
) {
    const otpPlugin = emailOTP({
        storeOTP: "encrypted",
        changeEmail: { enabled: true, verifyCurrentEmail: true },
        async sendVerificationOTP({ email: to, otp, type }, ctx) {
            if (type === "forget-password") return;
            const message = createCodeEmail(to, otp, type);
            // Better Auth catches mail hook exceptions. Report failure on this request instead.
            const { data: deliveryError, error } = await tryCatchAsync(() =>
                email.sendAsync(message),
            );
            if (error || deliveryError) ctx?.setStatus(503);
        },
    });

    return betterAuth({
        baseURL: config.origin,
        trustedOrigins: config.trustedOrigins,
        secret: config.secret,
        database: drizzleAdapter(db, {
            provider: "sqlite",
            schema: {
                user: userTable,
                session: sessionTable,
                account: accountTable,
                verification: verificationTable,
            },
        }),
        advanced: { cookiePrefix: config.cookiePrefix },
        // Drizzle diagnostics in provider logs include session tokens.
        logger: { disabled: true },
        rateLimit: { enabled: config.isRateLimitEnabled },
        user: { deleteUser: { enabled: true } },
        plugins: [otpPlugin],
        // The plugin includes password creation via reset. This app is passwordless.
        disabledPaths: [
            otpPlugin.endpoints.requestPasswordResetEmailOTP.path,
            otpPlugin.endpoints.forgetPasswordEmailOTP.path,
            otpPlugin.endpoints.resetPasswordEmailOTP.path,
            "/error", // Built-in HTML error page; APIs here don't serve documents.
        ],
    });
}
