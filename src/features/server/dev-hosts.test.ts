import { expect, test } from "bun:test";
import { getDevelopmentHosts } from "./dev-hosts";

const wifi = {
    address: "192.168.1.42",
    family: "IPv4",
    internal: false,
    netmask: "255.255.255.0",
    cidr: "192.168.1.42/24",
    mac: "00:00:00:00:00:00",
} as const;
const interfaces = {
    wifi: [wifi],
    vpn: [{ ...wifi, address: "100.64.12.34" }],
    duplicate: [wifi],
    down: undefined,
    loopback: [
        { ...wifi, internal: true, address: "127.0.0.2" },
        {
            ...wifi,
            family: "IPv6" as const,
            internal: true,
            address: "::1",
            scopeid: 0,
        },
    ],
};

test("default development keeps the app and mailbox on loopback", () => {
    const { app, dashboard } = getDevelopmentHosts(false, interfaces);
    expect(app.listeners).toEqual(["127.0.0.1", "[::1]"]);
    expect(app.addresses).toEqual(app.listeners);
    expect(dashboard).toEqual({ host: "127.0.0.1", addresses: ["127.0.0.1"] });
});

test("network mode binds once per family but prints real IPv4 addresses for both services", () => {
    const { app, dashboard } = getDevelopmentHosts(true, interfaces);
    const addresses = ["127.0.0.1", "192.168.1.42", "100.64.12.34"];
    expect(app.listeners).toEqual(["0.0.0.0", "[::1]"]);
    expect(app.addresses).toEqual([...addresses, "[::1]"]);
    expect(dashboard).toEqual({ host: "0.0.0.0", addresses });
});

test("IPv4-only machines don't attempt an IPv6 bind", () => {
    const { app } = getDevelopmentHosts(true, { wifi: [wifi] });
    expect(app.listeners).toEqual(["0.0.0.0"]);
    expect(app.addresses).toEqual(["127.0.0.1", wifi.address]);
});
