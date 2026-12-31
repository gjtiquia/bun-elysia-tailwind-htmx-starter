import { Elysia } from "elysia";
import * as index from "./index";
import * as polling from "./polling";
import * as sse from "./sse";
import * as websocket from "./websocket";

export default function router() {
    return new Elysia({ prefix: "/realtime" })
        .get("/", () => index.GET())
        .get("/polling", () => polling.GET())
        .get("/sse", () => sse.GET())
        .get("/websocket", () => websocket.GET());
}
