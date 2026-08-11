import { NhostClient } from "@nhost/nextjs";

export const nhost = new NhostClient({
  subdomain: process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN!,
  region: process.env.NEXT_PUBLIC_NHOST_REGION!,
});

// Helper to get the current access token
export function getAccessToken(): string | null {
  try {
    return nhost.auth.getAccessToken() ?? null;
  } catch {
    return null;
  }
}
