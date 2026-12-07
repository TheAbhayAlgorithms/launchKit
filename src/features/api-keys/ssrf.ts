import dns from "node:dns/promises";
import net from "node:net";

/**
 * Returns true if the given IPv4 or IPv6 address belongs to a private,
 * loopback, link-local, or reserved range.
 */
export function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();

  if (net.isIPv4(normalized)) {
    const parts = normalized.split(".").map(Number);
    const a = parts[0] ?? 0;
    const b = parts[1] ?? 0;

    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("fe80")) return true;
    if (normalized.startsWith("::ffff:")) {
      return isPrivateIp(normalized.slice("::ffff:".length));
    }
    return false;
  }

  return true;
}

export type DnsLookupFn = (
  hostname: string
) => Promise<Array<{ address: string }>>;

const defaultLookup: DnsLookupFn = async (hostname) => {
  return dns.lookup(hostname, { all: true });
};

/**
 * Validates an outgoing webhook URL against SSRF vectors:
 * - Requires HTTPS
 * - Rejects localhost, .local, .internal hostnames
 * - Rejects private/loopback/link-local IP literals and DNS resolutions
 */
export async function validateWebhookUrl(
  rawUrl: string,
  lookupFn: DnsLookupFn = defaultLookup
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid webhook URL.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Webhook URL must use HTTPS.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Webhook URL cannot target internal or local hosts.");
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error("Webhook URL cannot target private or loopback IPs.");
    }
    return parsed;
  }

  const records = await lookupFn(hostname);
  if (records.length === 0) {
    throw new Error("Webhook hostname did not resolve.");
  }

  for (const record of records) {
    if (isPrivateIp(record.address)) {
      throw new Error("Webhook hostname resolves to a private or reserved IP.");
    }
  }

  return parsed;
}
