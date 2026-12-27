// The editor on a phone: picture on top, timeline under it, and the panels in a sheet from below.
import { useState, useSyncExternalStore } from "react";
import { AssetsPanel } from "@/components/editor/panels/assets";
import { PropertiesPanel } from "@/components/editor/panels/properties";
import { Timeline } from "@/timeline/components";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, PlusSignIcon, SlidersHorizontalIcon } from "@hugeicons/core-free-icons";

const query = "(max-width: 860px)";
const subscribe = (f: () => void) => {
	const m = window.matchMedia(query);
	m.addEventListener("change", f);
	return () => m.removeEventListener("change", f);
};
export const useIsPhone = () => useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);

export function PhoneLayout({ preview }: { preview: React.ReactNode }) {
	const [sheet, setSheet] = useState<"add" | "change" | null>(null);
	const tab = (key: "add" | "change", label: string, icon: typeof PlusSignIcon) => (
		<button type="button" aria-pressed={sheet === key} onClick={() => setSheet(sheet === key ? null : key)}>
			<HugeiconsIcon icon={icon} className="size-5" />
			{label}
		</button>
	);
	return (
		<div className="oa-phone">
			<div className="oa-phone-preview">{preview}</div>
			<div className="oa-phone-timeline">
				<Timeline />
			</div>
			{sheet && (
				<section className="oa-phone-sheet" aria-label={sheet === "add" ? "Add" : "Change"}>
					<header>
						<b className="oa-title">{sheet === "add" ? "Add" : "Change the clip"}</b>
						<button type="button" aria-label="Close" onClick={() => setSheet(null)}>
							<HugeiconsIcon icon={Cancel01Icon} className="size-5" />
						</button>
					</header>
					<div>{sheet === "add" ? <AssetsPanel /> : <PropertiesPanel />}</div>
				</section>
			)}
			<nav className="oa-phone-tabs">
				{tab("add", "Add", PlusSignIcon)}
				{tab("change", "Change", SlidersHorizontalIcon)}
			</nav>
		</div>
	);
}
