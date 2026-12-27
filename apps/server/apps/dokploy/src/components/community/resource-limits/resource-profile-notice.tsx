// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
interface ResourceProfile {
	resourceLimitsOverride?: boolean;
	canOverride?: boolean;
	limits?: Record<string, string | null | undefined>;
}
export const ResourceProfileNotice = (_: { id: string; type: string }) => null;
export const useResourceProfile = (
	_id: string,
	_type: string,
): { data: ResourceProfile | undefined } => ({ data: undefined });
