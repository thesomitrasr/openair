import type { IncomingMessage, ServerResponse } from "node:http";
import { validateRequest } from "@dokploy/server";
import { createTRPCContext } from "@/server/api/trpc";
import { readBody, sendJson } from "../http";
import { callTool, toolDefinitions } from "../mcp/tools";

/**
 * The server's own assistant tools for the page that is open on this computer.
 * They run as the person who is signed in, with that person's rights. The
 * custom header keeps other websites out: a page elsewhere can't send it.
 */
export default async function handler(
	req: IncomingMessage,
	res: ServerResponse,
) {
	const host = (req.headers.host || "").replace(/:\d+$/, "");
	if (
		!["127.0.0.1", "localhost", "[::1]"].includes(host) ||
		req.headers["x-openair"] !== "1"
	) {
		return sendJson(res, 404, { error: "Not Found" });
	}
	const { session, user } = await validateRequest(req);
	if (!user || !session) return sendJson(res, 401, { error: "Sign in first" });
	if (req.method === "GET") {
		return sendJson(res, 200, { tools: toolDefinitions });
	}
	if (req.method !== "POST") {
		return sendJson(res, 405, { error: "Method Not Allowed" });
	}
	const parsed = await readBody(req, res, 1_000_000);
	if (!parsed) return;
	const { name, arguments: args } = (parsed.body ?? {}) as {
		name?: string;
		arguments?: Record<string, unknown>;
	};
	const ctx = await createTRPCContext({ req, res } as never);
	return sendJson(res, 200, await callTool(ctx, String(name), args ?? {}));
}
