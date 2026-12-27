/**
 * TheOpenAir Server sends no usage data to anyone. These functions keep the
 * names the rest of the code calls, and do nothing.
 */
export const POSTHOG_HOST = "";
export const getPostHogKey = (): string | null => null;
export const stableEventUuid = (seed: string) => seed;
export const getPostHogSessionId = (_headers: unknown): string | null => null;
export const captureEvent = async (_event: Record<string, unknown>) => {};
export const trackDeploymentResult = async (
	_deploymentId: string,
	_status: "done" | "error",
) => {};
