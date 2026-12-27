export function validateFileKey(key: string): Error | null {
    // A storage key is a single filename, never a path or a client-supplied display name.
    if (!/^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(key) || key.endsWith(".")) {
        return new Error("Invalid storage key");
    }

    return null;
}
