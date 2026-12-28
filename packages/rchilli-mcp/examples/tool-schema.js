import { createClientFromEnvironment } from "./create-client.js";

let client;
try {
    const name = process.argv[2];
    if (!name) throw new Error("Tool name required");
    client = await createClientFromEnvironment();
    await client.connect();
    const schema = await client.getToolSchema(name);
    console.log("Tool:", name);
    console.log(JSON.stringify(schema, null, 2));
} catch (error) {
    console.error("Tool schema test failed:", "Check the authentication mode, input and connection.");
    process.exitCode = 1;
} finally {
    if (client) await client.close();
}
