import { expect, onTestFinished, spyOn, test } from "bun:test";
import { createServer as createMailbox } from "emulates/resend/server";
import { createEmailService } from "./index";

test("send both HTML and plain text from the configured address", async () => {
    const mailbox = await createMailbox();
    onTestFinished(() => mailbox.close());
    const email = createEmailService(
        "re_fixture",
        "sender@example.test",
        mailbox.url,
    );

    const error = await email.sendAsync({
        to: "reader@example.test",
        subject: "Order confirmation",
        html: "<p>Order <strong>42</strong> received.</p>",
        text: "Order 42 received.",
    });
    expect(error).toBeNull();

    const outbox = await fetch(mailbox.url + "/__admin/outbox");
    const { messages } = await outbox.json();
    expect(messages).toMatchObject([
        {
            from: "sender@example.test",
            to: ["reader@example.test"],
            subject: "Order confirmation",
            html: "<p>Order <strong>42</strong> received.</p>",
            text: "Order 42 received.",
        },
    ]);
});

test("a rejected address returns an error with the provider's cause", async () => {
    const mailbox = await createMailbox();
    onTestFinished(() => mailbox.close());
    const email = createEmailService(
        "re_fixture",
        "sender@example.test",
        mailbox.url,
    );
    // Resend logs rejected requests outside production.
    using diagnostic = spyOn(console, "error").mockImplementation(() => {});
    const error = await email.sendAsync({
        to: "not an address",
        subject: "Order confirmation",
        html: "<p>Order received.</p>",
        text: "Order received.",
    });

    expect(error).toBeInstanceOf(Error);
    expect(error?.cause).toMatchObject({
        name: "validation_error",
        statusCode: 422,
    });
});
