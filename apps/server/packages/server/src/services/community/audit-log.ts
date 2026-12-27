// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
import type {
	AuditAction,
	AuditResourceType,
	AuditStatus,
} from "../../db/schema/audit-log";

export type { AuditAction, AuditResourceType, AuditStatus };

interface AuditEntry {
	action: AuditAction;
	resourceType: AuditResourceType;
	[more: string]: unknown;
}
/** The activity log is not part of this app, so nothing is written down. */
export const createAuditLog = async (_entry: AuditEntry): Promise<void> => {};
export const auditAccountEvent = async (
	_who: { userId?: string; email?: string },
	_entry: AuditEntry,
): Promise<void> => {};
