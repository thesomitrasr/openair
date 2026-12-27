// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
import { getPublicWhitelabelingConfig } from "@dokploy/server";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "@/server/api/trpc";

export const whitelabelingRouter = createTRPCRouter({
	get: protectedProcedure.query(() => getPublicWhitelabelingConfig()),
	getPublic: publicProcedure.query(() => getPublicWhitelabelingConfig()),
});
