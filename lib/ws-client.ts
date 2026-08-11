import { createClient } from "graphql-ws";
import { getAccessToken } from "./nhost";

let wsClient: ReturnType<typeof createClient> | null = null;

export function getWsClient() {
  if (wsClient) return wsClient;

  const subdomain = process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN;
  const region = process.env.NEXT_PUBLIC_NHOST_REGION;
  const wsUrl = `wss://${subdomain}.hasura.${region}.nhost.run/v1/graphql`;

  wsClient = createClient({
    url: wsUrl,
    connectionParams: async () => {
      const token = getAccessToken();
      return {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      };
    },
    retryAttempts: 5,
    on: {
      error: (err) => console.error("[WS] Error:", err),
      connected: () => console.log("[WS] Connected"),
    },
  });

  return wsClient;
}

/** Subscribe to a GraphQL subscription and call onData with each result */
export function subscribe<T>(
  query: string,
  variables: Record<string, any>,
  onData: (data: T) => void,
  onError?: (err: Error) => void
): () => void {
  const client = getWsClient();

  const unsubscribe = client.subscribe<{ data: T }>(
    { query, variables },
    {
      next: ({ data }) => {
        if (data) onData(data as unknown as T);
      },
      error: (err) => {
        console.error("[WS] Subscription error:", err);
        onError?.(err as Error);
      },
      complete: () => {
        console.log("[WS] Subscription complete");
      },
    }
  );

  return unsubscribe;
}
