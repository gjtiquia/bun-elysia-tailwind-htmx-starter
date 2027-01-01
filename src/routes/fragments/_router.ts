import { Elysia } from "elysia";
import type { Services } from "../../router";
import counter from "./counter/_router";
import images from "./images/_router";
import prefetch from "./prefetch/_router";

export default function router(services: Services) {
    return new Elysia({ prefix: "/fragments" })
        .use(counter(services))
        .use(images(services))
        .use(prefetch(services));
}
