// Gives every unnamed field and button the name written next to it, for screen readers and for the assistant.
const text = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, " ").trim().slice(0, 60) || "";

function name(e: HTMLElement) {
	if (e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.title || (e as HTMLInputElement).labels?.length || (e.tagName === "BUTTON" && text(e))) return;
	if ((e as HTMLInputElement).placeholder) return;
	if (e.style.cursor.endsWith("resize")) return void e.setAttribute("aria-label", "Drag to resize");
	if (e.className.includes("rounded-full bg-white")) return void e.setAttribute("aria-label", "Drag to turn");
	let at: Element | null = e;
	for (let i = 0; at && i < 6; i++) {
		at = at.parentElement;
		const label = text(at?.querySelector("label")) || (i < 2 && text(at).length < 32 ? text(at) : "");
		if (label) {
			e.setAttribute("aria-label", e.tagName === "BUTTON" && !/combobox|switch/.test(e.role ?? "") ? `${label}: change` : label);
			return;
		}
	}
	if (e.tagName === "CANVAS") e.setAttribute("aria-label", "Picture");
}
const sweep = () => {
	for (const e of document.querySelectorAll<HTMLElement>("input:not([type=hidden]),textarea,button,canvas,[role=slider],[role=combobox],[role=switch]")) name(e);
};
export function keepNames() {
	let waiting = 0;
	const later = () => {
		window.clearTimeout(waiting);
		waiting = window.setTimeout(sweep, 120);
	};
	new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
	later();
}
