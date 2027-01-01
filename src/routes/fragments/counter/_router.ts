import { Elysia } from "elysia";
import type { Services } from "../../../router";
import * as increment from "./increment";

export default function router(services: Services) {
    return new Elysia({ prefix: "/counter" }).post("/increment", () =>
        increment.POST(services),
    );
}
