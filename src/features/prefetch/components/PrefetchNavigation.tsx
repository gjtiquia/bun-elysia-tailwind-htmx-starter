import { Html } from "@elysia/html";

const pages = [
    { name: "Static", href: "/prefetch/static", canPrefetch: true },
    { name: "Counter", href: "/prefetch/counter", canPrefetch: true },
    { name: "Images", href: "/prefetch/images", canPrefetch: false },
    { name: "Account", href: "/prefetch/account", canPrefetch: false },
] as const;

type Page = (typeof pages)[number];
export type PageName = Page["name"];

export function PrefetchNavigation({ current }: { current: PageName }) {
    return (
        <nav aria-label="Prefetch examples" class="flex flex-wrap gap-4">
            {pages.map((page) =>
                page.name === current ? (
                    <span aria-current="page">{page.name}</span>
                ) : (
                    <PageLink page={page} />
                ),
            )}
        </nav>
    );
}

export function PrefetchPagination({ current }: { current: PageName }) {
    const index = pages.findIndex((page) => page.name === current);
    const previous = pages[index - 1];
    const next = pages[index + 1];
    return (
        <nav aria-label="Pagination" class="flex flex-wrap gap-4">
            {previous && <PageLink page={previous} direction="Previous" />}
            {next && <PageLink page={next} direction="Next" />}
        </nav>
    );
}

function PageLink({
    page,
    direction,
}: {
    page: Page;
    direction?: "Previous" | "Next";
}) {
    return (
        <a
            href={page.href}
            class="underline"
            data-js-prefetch={page.canPrefetch ? "" : undefined}
        >
            {direction ? `${direction}: ${page.name}` : page.name}
        </a>
    );
}
