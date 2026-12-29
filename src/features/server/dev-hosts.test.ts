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

test("default development advertises only loopback origins", () => {
    const hosts = getDevelopmentHosts(false, interfaces);
    expect(hosts.listeners).toEqual(["127.0.0.1", "[::1]"]);
    expect(hosts.ipv4).toEqual({ host: "127.0.0.1", addresses: ["127.0.0.1"] });
    expect(hosts.getOrigins(3001)).toEqual([
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://[::1]:3001",
    ]);
});

test("network mode binds once per family and advertises real addresses on the selected port", () => {
    const hosts = getDevelopmentHosts(true, interfaces);
    const addresses = ["127.0.0.1", "192.168.1.42", "100.64.12.34"];
    expect(hosts.listeners).toEqual(["0.0.0.0", "[::1]"]);
    expect(hosts.ipv4).toEqual({ host: "0.0.0.0", addresses });
    expect(hosts.getOrigins(3002)).toEqual([
        "http://localhost:3002",
        "http://127.0.0.1:3002",
        "http://192.168.1.42:3002",
        "http://100.64.12.34:3002",
        "http://[::1]:3002",
    ]);
});

test("without external interfaces only IPv4 loopback URLs are advertised", () => {
    const hosts = getDevelopmentHosts(true, {});
    expect(hosts.listeners).toEqual(["0.0.0.0"]);
    expect(hosts.getOrigins(80)).toEqual([
        "http://localhost",
        "http://127.0.0.1",
    ]);
});
