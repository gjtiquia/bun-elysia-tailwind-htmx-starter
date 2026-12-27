import { expect, onTestFinished, test } from "bun:test";
import { requiredEnv } from "./index";

test("required settings reject missing or blank values and preserve supplied values", () => {
    const name = `TEST_${crypto.randomUUID()}`;
    onTestFinished(() => {
        delete process.env[name];
    });

    expect(() => requiredEnv(name)).toThrow(name);
    process.env[name] = "  ";
    expect(() => requiredEnv(name)).toThrow(name);
    process.env[name] = " configured ";
    expect(requiredEnv(name)).toBe(" configured ");
});
