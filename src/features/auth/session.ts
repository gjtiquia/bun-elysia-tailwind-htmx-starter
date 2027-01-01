import { isAPIError } from "better-auth/api";
import { tryCatchAsync } from "../../lib/try-catch";
import type { AuthService } from "./service";

export async function getSessionAsync(auth: AuthService, request: Request) {
    const { data, error } = await tryCatchAsync(() =>
        auth.api.getSession({ headers: request.headers, returnHeaders: true }),
    );
    // A concurrent revocation during refresh means the visitor is signed out.
    if (error && !(isAPIError(error) && error.statusCode === 401)) {
        return { data: null, error } as const;
    }

    const headers = data?.headers ?? new Headers();
    headers.set("cache-control", "no-store");
    const session = data?.response ?? null;
    return { data: { session, headers }, error: null } as const;
}
