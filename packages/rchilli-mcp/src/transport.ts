import {
    StreamableHTTPClientTransport
} from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import {
    RCHILLI_MCP_ENDPOINT
} from "./constants.js";

import { RChilliAuth } from "./auth.js";

import { RChilliMCPError } from "./errors.js";

export function createRChilliTransport(
    auth: RChilliAuth
): StreamableHTTPClientTransport {

    const endpoint = new URL(RCHILLI_MCP_ENDPOINT);

    return new StreamableHTTPClientTransport(
        endpoint,
        {
            redirectPolicy: "same-origin",

            reconnectionOptions: {
                maxReconnectionDelay: 30_000,
                initialReconnectionDelay: 1_000,
                reconnectionDelayGrowFactor: 1.5,
                maxRetries: 0
            },

            fetch: async (input, init) => {

                const request = new Request(input, init);

                const requestUrl = new URL(request.url);

                if (requestUrl.href !== endpoint.href) {

                    throw new RChilliMCPError(
                        "CONNECTION_ERROR",
                        "Untrusted MCP endpoint."
                    );
                }

                const method = request.method.toUpperCase();

                if (
                    method !== "GET" &&
                    method !== "POST" &&
                    method !== "DELETE"
                ) {
                    throw new RChilliMCPError(
                        "CONNECTION_ERROR",
                        "Unsupported HTTP method."
                    );
                }

                const accessToken =
                    await auth.getAccessToken();

                const headers = new Headers(request.headers);

                headers.set(
                    "Authorization",
                    `Bearer ${accessToken}`
                );

                try {

                    const response = await fetch(request, {
                        headers,
                        redirect: "error"
                    });

                    if (response.status === 401) {
                        auth.clearCache();
                    }

                    return response;

                } catch {

                    throw new RChilliMCPError(
                        "CONNECTION_ERROR",
                        "Unable to communicate with RChilli MCP."
                    );
                }
            }
        }
    );
}