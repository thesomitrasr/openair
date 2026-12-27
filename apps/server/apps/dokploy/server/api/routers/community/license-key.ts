// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";

export const licenseKeyRouter = createTRPCRouter({
	haveValidLicenseKey: protectedProcedure.query(() => false),
});
