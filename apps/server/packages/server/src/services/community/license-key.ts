// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
/** Features that need the original maker's paid license stay off. */
export const hasValidLicense = async (_organizationId: string) => false;
export const resolveOrganizationDefaultRole = async (_organizationId: string) =>
	"member";
