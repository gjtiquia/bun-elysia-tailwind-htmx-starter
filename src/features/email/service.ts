import { Resend } from "resend";
import { tryCatchAsync } from "../../lib/try-catch";

export function createEmailService(
    apiKey: string,
    from: string,
    baseUrl: string,
) {
    const resend = new Resend(apiKey, { baseUrl });

    async function sendAsync(message: {
        to: string;
        subject: string;
        html: string;
        text: string;
    }): Promise<Error | null> {
        const { data, error } = await tryCatchAsync(() =>
            resend.emails.send({ ...message, from }),
        );
        if (error) return error;
        if (data.error)
            return new Error(data.error.name, { cause: data.error });
        return null;
    }

    return { sendAsync };
}

export type EmailService = ReturnType<typeof createEmailService>;
