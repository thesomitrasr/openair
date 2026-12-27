// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";

const none: { role: string }[] = [];
export const customRoleRouter = createTRPCRouter({
	all: protectedProcedure.query(() => none),
});
