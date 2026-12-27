// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
import { createTRPCRouter, publicProcedure } from "@/server/api/trpc";

export const ssoRouter = createTRPCRouter({
	showSignInWithSSO: publicProcedure.query(() => false),
	enforceSSO: publicProcedure.query(() => false),
});
