import { readSecret } from "../db/constants";

export const HARDCODED_LEGACY_SECRET = "better-auth-secret-123456789";

const { BETTER_AUTH_SECRET, BETTER_AUTH_SECRET_FILE } = process.env;

function resolveBetterAuthSecret(): string {
	if (BETTER_AUTH_SECRET) {
		return BETTER_AUTH_SECRET;
	}
	if (BETTER_AUTH_SECRET_FILE) {
		return readSecret(BETTER_AUTH_SECRET_FILE);
	}
	if (process.env.NODE_ENV === "production") {
		// The original falls back to a key that anyone can read in its code.
		throw new Error(
			"No sign-in key. Set BETTER_AUTH_SECRET_FILE or BETTER_AUTH_SECRET; install.sh and start.bat do it for you.",
		);
	}
	return HARDCODED_LEGACY_SECRET;
}

export const betterAuthSecret = resolveBetterAuthSecret();
