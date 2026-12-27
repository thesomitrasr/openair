import os from "node:os";
import path from "node:path";
import { paths } from "@dokploy/server/constants";

export const getShell = () => {
	switch (os.platform()) {
		case "win32":
			return "powershell.exe";
		case "darwin":
			return "zsh";
		default:
			return "bash";
	}
};

/** This server's public address, or null when it can't be found within a few seconds. */
export const getPublicIpWithFallback = async (): Promise<string | null> => {
	const { publicIpv4, publicIpv6 } = await import("public-ip");
	const lookup = (find: () => Promise<string>) => {
		let timer: NodeJS.Timeout;
		const limit = new Promise<null>((resolve) => {
			timer = setTimeout(() => resolve(null), 4000);
		});
		return Promise.race([find().catch(() => null), limit]).finally(() =>
			clearTimeout(timer),
		);
	};
	return (await lookup(publicIpv4)) ?? (await lookup(publicIpv6));
};

export const readValidDirectory = (
	directory: string,
	serverId?: string | null,
) => {
	if (!/^[\w/. :[\]+@~(),=%-]{1,500}$/.test(directory)) {
		return false;
	}

	const { BASE_PATH } = paths(!!serverId);

	const resolvedBase = path.resolve(BASE_PATH);
	const resolvedDir = path.resolve(directory);

	return (
		resolvedDir === resolvedBase ||
		resolvedDir.startsWith(resolvedBase + path.sep)
	);
};
