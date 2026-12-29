import { Html } from "@elysia/html";
import { PrefetchLayout } from "./PrefetchLayout";

export function AccountPage({ isSignedIn }: { isSignedIn: boolean }) {
    return (
        <PrefetchLayout current="Account" refreshOnRestore>
            <p>
                No prefetch here. The server checks your session on this visit
                and tells the browser not to store the response.
            </p>
            {/* History can restore this document without running a new session check. Leave identifying details on /account. */}
            <p>{isSignedIn ? "Signed in." : "Not signed in."}</p>
            <a class="underline" href="/account">
                Open account
            </a>
        </PrefetchLayout>
    );
}
