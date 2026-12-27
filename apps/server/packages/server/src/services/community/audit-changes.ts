// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
export interface AuditChange {
	field: string;
	from?: unknown;
	to?: unknown;
}
export type AuditSnapshot = Record<string, unknown> | undefined;
export const takeAuditSnapshot = async (
	_path: string,
	_getRawInput: unknown,
	_who: { userId: string; organizationId: string },
): Promise<AuditSnapshot> => undefined;
