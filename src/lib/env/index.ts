export function requiredEnv(name: string): string {
    const value = process.env[name];
    if (!value?.trim()) {
        throw new Error(`${name} must be set!\nhint: check .env.example`);
    }

    return value;
}
