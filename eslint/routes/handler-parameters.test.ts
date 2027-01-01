import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

const path = "src/routes/api/books.ts";

test("handlers can skip unused parameters without changing the order", async () => {
    const messages = await lintSourceAsync(
        path,
        `
        import type { Services } from "../../router";
        interface BookInputs { id: string }
        export function GET() {}
        export function POST(request: Request, services: Services, inputs: BookInputs) {}
        export const PUT = (request: Request, inputs: { title: string }) => {};
        export const PATCH = (services: Services, inputs: BookInputs) => {};
        export function DELETE(inputs: BookInputs) {}
        export function HEAD(request: Request) {}
        export function OPTIONS(services: Services) {}
        export function helper(file: File, id: string) {}
        `,
        ["src/router.ts"],
    );
    expect(messages).toEqual([]);
});

test("check order and names on exported functions, expressions and aliases", async () => {
    const messages = await lintSourceAsync(
        path,
        `
        import type { Services } from "../../router";
        export function GET(services: Services, request: Request) {}
        export const POST = (image: File, services: Services) => {};
        export function PUT(req: Request) {}
        export const PATCH = function (inputs: { id: string }, services: Services) {};
        const remove = (id: string) => {};
        export { remove as DELETE };
        export function HEAD(request: Services) {}
        export function OPTIONS(services: Request) {}
        `,
        ["src/router.ts"],
    );
    expect(messages.map(({ line }) => line)).toEqual([3, 4, 5, 6, 8, 9, 10]);
    for (const message of messages)
        expect(message.messageId).toBe("parameters");
});

test("a local Request or Services lookalike is not an application dependency", async () => {
    const messages = await lintSourceAsync(
        path,
        `
        interface Request { key: string }
        interface Services { db: unknown }
        export function GET(request: Request) {}
        export function POST(services: Services) {}
    `,
    );
    expect(messages.map(({ line }) => line)).toEqual([4, 5]);
});

test("group route data in one required inputs object", async () => {
    const messages = await lintSourceAsync(
        path,
        `
        export function GET(inputs: string) {}
        export function POST(inputs: { image: File }, set: unknown) {}
        export function PATCH(inputs?: { name: string }) {}
        export function PUT(...inputs: string[]) {}
        export function HEAD(inputs: Request) {}
        export function DELETE(inputs: string[]) {}
        export function OPTIONS(inputs: File) {}
        `,
    );
    expect(messages.map(({ line }) => line)).toEqual([2, 3, 4, 5, 6, 7, 8]);
});

test("Elysia context stays in routers, including when imported under an alias", async () => {
    const source = `
        import type { Context as HttpContext } from "elysia";
        import { Html } from "@elysia/html";
        type Status = HttpContext["set"]["status"];
        type Headers = import("elysia").Context["headers"];
        export function GET() {}
    `;
    const messages = await lintSourceAsync(path, source);
    expect(messages.map(({ line }) => line)).toEqual([2, 5]);
    for (const message of messages)
        expect(message.message).toContain("Context");
    expect(await lintSourceAsync("src/routes/api/_router.ts", source)).toEqual(
        [],
    );
});
