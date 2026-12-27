// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { organization } from "../../db/schema";

export const getOrganizationOwnerId = async (organizationId: string) => {
	const found = await db.query.organization.findFirst({
		where: eq(organization.id, organizationId),
		columns: { ownerId: true },
	});
	return found?.ownerId ?? null;
};
