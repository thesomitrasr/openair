/** No customer list is kept anywhere outside this server, so these do nothing. */
export type HubSpotDeletionResult =
	| "deleted"
	| "not_found"
	| "skipped"
	| "failed";
export const getHubSpotUTK = (_cookieHeader?: string): string | null => null;
export const submitToHubSpot = async (
	_contact: Record<string, unknown>,
	_hutk?: string | null,
): Promise<boolean> => true;
export const deleteHubSpotContactByEmail = async (
	_email: string,
): Promise<HubSpotDeletionResult> => "skipped";
