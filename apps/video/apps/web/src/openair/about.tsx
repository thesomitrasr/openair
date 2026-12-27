import { BRAND } from "@/brand";

interface UI {
	about(a: object): void;
	menu(own: string): void;
}
const ui = () => (window as unknown as { OpenAirUI: UI }).OpenAirUI;

export const showApps = () => ui().menu(BRAND.slug);
export async function showAbout() {
	const notices = await fetch("/licenses.txt").then((r) => r.text()).catch(() => "");
	ui().about({ name: BRAND.name, version: BRAND.version, basedOn: BRAND.basedOn, notices });
}
