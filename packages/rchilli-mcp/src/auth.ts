import { RChilliMCPError } from "./errors.js";
import { validateAccessToken } from "./security.js";
import type {
    AuthenticationOptions
} from "./types.js";

const TOKEN_ENDPOINT =
    "https://mcp.rchilli.ai/token";

interface CachedToken {
    accessToken: string;
    expiresAt: number;
}

export class RChilliAuth {

    readonly #options: AuthenticationOptions;

    #cachedToken?: CachedToken;

    #pendingToken?: Promise<string>;

    constructor(options: AuthenticationOptions) {

        const modes = [
            options.accessToken !== undefined,
            options.accessTokenProvider !== undefined,
            options.clientId !== undefined ||
            options.clientSecret !== undefined
        ].filter(Boolean).length;

        if (modes !== 1) {
            throw new RChilliMCPError(
                "AUTHENTICATION_ERROR",
                "Exactly one authentication method is required."
            );
        }

        if (options.accessToken !== undefined) {
            validateAccessToken(options.accessToken);
        }

        if (
            options.accessTokenProvider !== undefined &&
            typeof options.accessTokenProvider !== "function"
        ) {
            throw new RChilliMCPError(
                "AUTHENTICATION_ERROR",
                "Invalid access token provider."
            );
        }

        if (
            options.clientId !== undefined ||
            options.clientSecret !== undefined
        ) {
            if (
                typeof options.clientId !== "string" ||
                !options.clientId.trim() ||
                typeof options.clientSecret !== "string" ||
                !options.clientSecret.trim()
            ) {
                throw new RChilliMCPError(
                    "AUTHENTICATION_ERROR",
                    "Client ID and Client Secret are required."
                );
            }
        }

        this.#options = { ...options };
    }

    async getAccessToken(): Promise<string> {

        if (this.#options.accessToken !== undefined) {
            return this.#options.accessToken;
        }

        if (this.#options.accessTokenProvider) {

            try {
                const token =
                    await this.#options.accessTokenProvider();

                validateAccessToken(token);

                return token;

            } catch {
                throw new RChilliMCPError(
                    "AUTHENTICATION_ERROR",
                    "Unable to obtain an OAuth access token."
                );
            }
        }

        if (
            this.#cachedToken &&
            Date.now() < this.#cachedToken.expiresAt
        ) {
            return this.#cachedToken.accessToken;
        }

        if (this.#pendingToken) {
            return this.#pendingToken;
        }

        this.#pendingToken = this.#requestToken();

        try {
            return await this.#pendingToken;
        } finally {
            this.#pendingToken = undefined;
        }
    }

    async #requestToken(): Promise<string> {

        const body = new URLSearchParams({
            grant_type: "client_credentials",
            client_id: this.#options.clientId!,
            client_secret: this.#options.clientSecret!
        });

        try {

            const response = await fetch(TOKEN_ENDPOINT, {
                method: "POST",
                headers: {
                    "Content-Type":
                        "application/x-www-form-urlencoded",
                    "Accept": "application/json"
                },
                body,
                redirect: "error",
                signal: AbortSignal.timeout(30_000)
            });

            if (!response.ok) {
                await response.body?.cancel();

                throw new Error("Token request failed.");
            }

            const data = await response.json() as {
                access_token?: unknown;
                token_type?: unknown;
                expires_in?: unknown;
            };

            validateAccessToken(data.access_token);

            if (
                typeof data.token_type !== "string" ||
                data.token_type.toLowerCase() !== "bearer"
            ) {
                throw new Error("Invalid token type.");
            }

            if (
                typeof data.expires_in === "number" &&
                Number.isFinite(data.expires_in) &&
                data.expires_in > 0
            ) {

                const lifetimeMs =
                    data.expires_in * 1000;

                const renewalBuffer =
                    Math.min(60_000, lifetimeMs * 0.1);

                this.#cachedToken = {
                    accessToken: data.access_token,
                    expiresAt:
                        Date.now() +
                        lifetimeMs -
                        renewalBuffer
                };
            }

            return data.access_token;

        } catch {

            throw new RChilliMCPError(
                "AUTHENTICATION_ERROR",
                "RChilli OAuth authentication failed."
            );
        }
    }

    clearCache(): void {
        this.#cachedToken = undefined;
    }
}