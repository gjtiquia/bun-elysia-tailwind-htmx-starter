import { networkInterfaces } from "node:os";

export function getDevelopmentHosts(
    isNetworkMode: boolean,
    interfaces = networkInterfaces(),
) {
    const entries = Object.values(interfaces).flatMap((values) => values ?? []);
    const ipv6Listeners = entries.some(({ address }) => address === "::1")
        ? ["[::1]"]
        : [];
    const host = isNetworkMode ? "0.0.0.0" : "127.0.0.1";
    // Bind the wildcard, but only advertise and trust actual interface addresses.
    const ipv4Addresses = new Set(["127.0.0.1"]);
    if (isNetworkMode) {
        for (const entry of entries) {
            if (entry.family === "IPv4" && !entry.internal)
                ipv4Addresses.add(entry.address);
        }
    }
    return {
        listeners: [host, ...ipv6Listeners],
        ipv4: { host, addresses: [...ipv4Addresses] },
        getOrigins(port: number) {
            return ["localhost", ...ipv4Addresses, ...ipv6Listeners].map(
                (address) => new URL(`http://${address}:${port}`).origin,
            );
        },
    };
}
