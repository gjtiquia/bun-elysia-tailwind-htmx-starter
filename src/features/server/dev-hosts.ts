import { networkInterfaces } from "node:os";

export function getDevelopmentHosts(
    network: boolean,
    interfaces = networkInterfaces(),
) {
    const entries = Object.values(interfaces).flatMap((values) => values ?? []);
    const ipv6 = entries.some(({ address }) => address === "::1")
        ? ["[::1]"]
        : [];
    const host = network ? "0.0.0.0" : "127.0.0.1";
    // Bind the wildcard, but only advertise and trust actual interface addresses.
    const addresses = new Set(["127.0.0.1"]);
    if (network) {
        for (const entry of entries) {
            if (entry.family === "IPv4" && !entry.internal)
                addresses.add(entry.address);
        }
    }
    return {
        app: {
            listeners: [host, ...ipv6],
            addresses: [...addresses, ...ipv6],
        },
        dashboard: { host, addresses: [...addresses] },
    };
}
