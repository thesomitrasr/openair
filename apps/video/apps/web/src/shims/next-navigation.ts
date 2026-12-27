import { useSyncExternalStore } from "react";

const subscribe = (listener: () => void) => {
	window.addEventListener("hashchange", listener);
	return () => window.removeEventListener("hashchange", listener);
};
const read = () => window.location.hash.slice(1) || "/projects";

export const usePathname = () => useSyncExternalStore(subscribe, read);
export const useParams = () => ({ project_id: usePathname().split("/")[2] ?? "" });

const router = {
	push: (to: string) => {
		window.location.hash = to;
	},
	replace: (to: string) => {
		window.location.replace(`#${to}`);
	},
	back: () => window.history.back(),
};
export const useRouter = () => router;
