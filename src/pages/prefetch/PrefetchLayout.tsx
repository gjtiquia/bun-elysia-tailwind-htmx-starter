import { Html } from "@elysia/html";
import {
    PrefetchNavigation,
    PrefetchPagination,
    type PageName,
} from "../../features/prefetch/components/PrefetchNavigation";
import { BaseLayout } from "../layouts/BaseLayout";

export function PrefetchLayout({
    current,
    refreshOnRestore,
    children,
}: {
    current: PageName;
    refreshOnRestore?: boolean;
    children: JSX.Element | JSX.Element[];
}) {
    return (
        <BaseLayout title={`Starter - Prefetch - ${current}`}>
            <main
                class="flex flex-col gap-4 p-4"
                data-js-refresh-on-restore={refreshOnRestore ? "" : undefined}
            >
                <h1 class="font-bold">Prefetch: {current}</h1>
                <PrefetchNavigation current={current} />
                {children}
                <PrefetchPagination current={current} />
            </main>
        </BaseLayout>
    );
}
