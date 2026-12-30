import { Html } from "@elysia/html";
import { BaseLayout } from "../frontend/layouts/BaseLayout";

export function GET() {
    return <HomePage />;
}

function HomePage() {
    return (
        <BaseLayout title="Starter - Home">
            <main class="flex flex-col gap-4 p-4">
                <h1 class="font-bold">Starter</h1>
                <p>
                    Try Counter to compare an HTML update with a JSON snapshot.
                </p>
                <p>Try Images to preview, upload and download a picture.</p>
            </main>
        </BaseLayout>
    );
}
