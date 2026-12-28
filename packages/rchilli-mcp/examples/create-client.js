import { RChilliMCPClient, createMyAccountClient, RChilliMCPError } from "../dist/index.js";

export async function createClientFromEnvironment(env = process.env) {
    const mode = (env.RCHILLI_AUTH_MODE ?? "myaccount").trim().toLowerCase();
    const accessToken = env.RCHILLI_ACCESS_TOKEN || undefined;
    const clientId = env.RCHILLI_CLIENT_ID || undefined;
    const clientSecret = env.RCHILLI_CLIENT_SECRET || undefined;
    const invalid = () => {
        throw new RChilliMCPError("AUTHENTICATION_ERROR",
            "Select exactly one authentication mode and configure only its required fields.");
    };
    switch (mode) {
        case "myaccount":
            if (accessToken || clientId || clientSecret) invalid();
            return createMyAccountClient();
        case "client_credentials":
            if (!clientId || !clientSecret || accessToken) invalid();
            return new RChilliMCPClient({ clientId, clientSecret });
        case "access_token":
            if (!accessToken || clientId || clientSecret) invalid();
            return new RChilliMCPClient({ accessToken });
        default:
            return invalid();
    }
}
