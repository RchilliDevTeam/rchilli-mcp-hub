/**
 * Interactive RChilli MyAccount authorization for a local Node.js application.
 * Credentials and OAuth tokens are held in memory, never written to disk.
 */
import { auth, type OAuthClientProvider, type OAuthDiscoveryState }
    from "@modelcontextprotocol/sdk/client/auth.js";
import type {
    OAuthClientInformationMixed, OAuthClientMetadata, OAuthTokens
} from "@modelcontextprotocol/sdk/shared/auth.js";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { RCHILLI_MCP_ENDPOINT } from "./constants.js";
import { RChilliMCPClient } from "./client.js";
import { RChilliMCPError } from "./errors.js";
import { validateAccessToken } from "./security.js";

const endpoint = new URL(RCHILLI_MCP_ENDPOINT);
const LOGIN_TIMEOUT_MS = 300_000;

function fail(): never {
    throw new RChilliMCPError(
        "AUTHENTICATION_ERROR",
        "MyAccount sign-in failed, expired, or was cancelled. Verify RChilli OAuth discovery and retry."
    );
}

function trustedUrl(value: string | URL): URL {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.origin !== endpoint.origin ||
        url.username || url.password || url.hash) fail();
    return url;
}

/** Restrict all discovery, registration and token requests to RChilli's MCP origin. */
const oauthFetch: NonNullable<Parameters<typeof auth>[1]["fetchFn"]> =
    async (input, init) => {
        const request = new Request(input, init);
        trustedUrl(request.url);
        return fetch(request, {
            redirect: "error",
            signal: AbortSignal.any([
                request.signal,
                AbortSignal.timeout(30_000)
            ])
        });
    };

async function openBrowser(url: URL): Promise<void> {
    const target = trustedUrl(url).href;
    const [command, args] =
        process.platform === "win32"
            ? ["rundll32.exe", ["url.dll,FileProtocolHandler", target]] as const
            : process.platform === "darwin"
                ? ["open", [target]] as const
                : ["xdg-open", [target]] as const;

    await new Promise<void>((resolve, reject) => {
        const child = spawn(command, [...args], {
            shell: false, detached: true, stdio: "ignore"
        });
        child.once("error", reject);
        child.once("spawn", () => {
            child.unref();
            resolve();
        });
    });
}

export interface MyAccountOptions {
    timeoutMs?: number;
    /** Browser authorization deadline; defaults to five minutes. */
    loginTimeoutMs?: number;
    /** Optional local browser launcher. Treat authorization URLs as sensitive. */
    openAuthorizationUrl?: (url: URL) => void | Promise<void>;
}

/**
 * Returns a client after interactive OAuth Authorization Code + PKCE.
 * Call connect() on the returned client. Create a new client when the token expires.
 */
export async function createMyAccountClient(
    options: MyAccountOptions = {}
): Promise<RChilliMCPClient> {
    const loginTimeoutMs = options.loginTimeoutMs ?? LOGIN_TIMEOUT_MS;
    if (!Number.isSafeInteger(loginTimeoutMs) ||
        loginTimeoutMs < 100 || loginTimeoutMs > 600_000) {
        throw new RChilliMCPError("INVALID_ARGUMENT",
            "Login timeout must be between 100 and 600000 milliseconds.");
    }
    let stage = "initialization";
    const state = randomBytes(32).toString("base64url");
    let registration: OAuthClientInformationMixed | undefined;
    let tokens: OAuthTokens | undefined;
    let verifier: string | undefined;
    let discovery: OAuthDiscoveryState | undefined;
    let redirectUrl: string | undefined;
    let expectedIssuer: string | undefined;
    let requireIssuer = false;
    let awaitingCallback = false;
    let expiresAt = Infinity;

    let complete!: (code: string) => void;
    let cancel!: (error: Error) => void;
    const callback = new Promise<string>((resolve, reject) => {
        complete = resolve;
        cancel = reject;
    });
    // A timeout or denial may arrive while the SDK is still finishing discovery.
    void callback.catch(() => {});
    const callbackError = () => new Error("Authorization callback failed.");

    const server = createServer((req, res) => {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.setHeader("Referrer-Policy", "no-referrer");
        res.setHeader("Content-Security-Policy", "default-src 'none'");
        res.setHeader("X-Content-Type-Options", "nosniff");

        if (!redirectUrl || !req.url || req.method !== "GET") {
            res.writeHead(404).end("Not found.");
            return;
        }

        try {
            const target = new URL(redirectUrl);
            const url = new URL(req.url, target);
            if (req.headers.host !== target.host ||
                url.origin !== target.origin || url.pathname !== target.pathname) {
                res.writeHead(404).end("Not found.");
                return;
            }
            const p = url.searchParams;
            const issuer = p.get("iss");
            if (!awaitingCallback || p.getAll("state").length !== 1 ||
                p.get("state") !== state || p.getAll("iss").length > 1 ||
                (requireIssuer && !issuer) ||
                (issuer !== null && issuer !== expectedIssuer)) {
                res.writeHead(400).end("Invalid authorization callback.");
                return;
            }

            if (p.getAll("error").length > 1 || (p.has("error") && p.has("code"))) {
                res.writeHead(400).end("Invalid authorization callback.");
                return;
            }
            if (p.has("error")) {
                awaitingCallback = false;
                res.writeHead(400).end("Authorization was not completed. Return to the application.");
                cancel(callbackError());
                return;
            }

            const code = p.get("code");
            if (p.getAll("code").length !== 1 || !code || code.length > 8192) {
                res.writeHead(400).end("Invalid authorization callback.");
                return;
            }
            awaitingCallback = false;
            res.writeHead(200).end("Authorization received. Return to the application.");
            complete(code);
        } catch {
            res.writeHead(400).end("Invalid authorization callback.");
        }
    });
    server.headersTimeout = 10_000;
    server.requestTimeout = 10_000;

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        stage = "callback_server_start";
        await new Promise<void>((resolve, reject) => {
            server.once("error", reject);
            server.listen(0, "127.0.0.1", resolve);
        });
        const address = server.address();
        if (!address || typeof address === "string") fail();
        redirectUrl = `http://127.0.0.1:${address.port}/callback`;
        const metadata: OAuthClientMetadata = {
            client_name: "RChilli MCP SDK",
            redirect_uris: [redirectUrl],
            grant_types: ["authorization_code"],
            response_types: ["code"],
            token_endpoint_auth_method: "none"
        };

        const provider: OAuthClientProvider = {
            redirectUrl,
            clientMetadata: metadata,
            state: () => state,
            clientInformation: () => registration,
            saveClientInformation: info => { registration = info; },
            tokens: () => tokens,
            saveTokens: value => {
                validateAccessToken(value.access_token);
                if (value.token_type.toLowerCase() !== "bearer") fail();
                const seconds = value.expires_in;
                if (typeof seconds === "number") {
                    if (!Number.isFinite(seconds) || seconds <= 0) fail();
                    expiresAt = Date.now() + Math.min(seconds * 1000, Number.MAX_SAFE_INTEGER - Date.now());
                }
                tokens = value;
            },
            saveCodeVerifier: value => { verifier = value; },
            codeVerifier: () => {
                if (!verifier) fail();
                return verifier;
            },
            saveDiscoveryState: value => {
                const m = value.authorizationServerMetadata;
                if (!m || !m.issuer || !m.authorization_endpoint ||
                    !m.token_endpoint || !m.registration_endpoint ||
                    !m.code_challenge_methods_supported?.includes("S256")) fail();
                trustedUrl(value.authorizationServerUrl);
                trustedUrl(m.issuer);
                trustedUrl(m.authorization_endpoint);
                trustedUrl(m.token_endpoint);
                trustedUrl(m.registration_endpoint);
                if (m.token_endpoint_auth_methods_supported &&
                    !m.token_endpoint_auth_methods_supported.includes("none")) fail();
                expectedIssuer = m.issuer;
                requireIssuer = (m as unknown as Record<string, unknown>)
                    .authorization_response_iss_parameter_supported === true;
                discovery = value;
            },
            discoveryState: () => discovery,
            redirectToAuthorization: async url => {
                trustedUrl(url);
                const authorizationEndpoint = discovery?.authorizationServerMetadata?.authorization_endpoint;
                if (!authorizationEndpoint || url.origin !== trustedUrl(authorizationEndpoint).origin ||
                    url.pathname !== trustedUrl(authorizationEndpoint).pathname ||
                    url.searchParams.get("state") !== state ||
                    url.searchParams.get("redirect_uri") !== redirectUrl ||
                    url.searchParams.get("response_type") !== "code" ||
                    url.searchParams.get("code_challenge_method") !== "S256" ||
                    !url.searchParams.get("code_challenge")) fail();
                stage = "authorization_callback";
                awaitingCallback = true;
                timer = setTimeout(() => {
                    awaitingCallback = false;
                    cancel(callbackError());
                }, loginTimeoutMs);
                // Bound the launcher as well as the callback wait. A custom launcher
                // may itself wait for the browser callback before returning.
                await Promise.race([
                    Promise.resolve().then(() =>
                        (options.openAuthorizationUrl ?? openBrowser)(url)),
                    callback.then(() => undefined)
                ]);
            }
        };

        const oauthOptions = { serverUrl: endpoint, fetchFn: oauthFetch };
        stage = "oauth_discovery_and_registration";
        const first = await auth(provider, oauthOptions);
        if (first !== "REDIRECT") fail();
        stage = "authorization_callback";
        const code = await callback;
        if (timer) clearTimeout(timer);
        stage = "authorization_code_exchange";
        const second = await auth(provider, { ...oauthOptions, authorizationCode: code });
        stage = "token_validation";
        const received = await provider.tokens();
        if (second !== "AUTHORIZED" || !received) fail();

        // Capture only the access token, not registration data or refresh credentials.
        const accessToken = received.access_token;
        return new RChilliMCPClient({
            ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
            accessTokenProvider: () => {
                if (Date.now() >= expiresAt) {
                    throw new RChilliMCPError("AUTHENTICATION_ERROR",
                        "MyAccount access token expired. Sign in again.");
                }
                return accessToken;
            }
        });
    } catch {
        throw new RChilliMCPError("AUTHENTICATION_ERROR",
            `MyAccount authentication failed at stage: ${stage}.`);
    } finally {
        if (timer) clearTimeout(timer);
        awaitingCallback = false;
        registration = undefined;
        tokens = undefined;
        verifier = undefined;
        discovery = undefined;
        if (server.listening) {
            await new Promise<void>(resolve => {
                server.close(() => resolve());
                server.closeAllConnections();
            });
        }
    }
}
