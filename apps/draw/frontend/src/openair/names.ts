// Gives every button the name its tooltip shows, so screen readers and the assistant can tell them apart.
export function nameEverything() {
	const name = (element: Element) => {
		if (element.hasAttribute("aria-label") || element.textContent?.trim()) return;
		const label = element.getAttribute("data-tooltip-label") || element.closest("[data-tooltip-label]")?.getAttribute("data-tooltip-label");
		if (label) element.setAttribute("aria-label", label.replace(/[*_`]/g, ""));
	};
	const all = (root: ParentNode) => root.querySelectorAll("button, input, [role], [data-tooltip-label], [tabindex]").forEach(name);
	new MutationObserver((changes) => {
		changes.forEach((change) => {
			if (change.type === "attributes" && change.target instanceof Element) {
				change.target.removeAttribute("aria-label");
				name(change.target);
			}
			change.addedNodes.forEach((node) => {
				if (!(node instanceof Element)) return;
				name(node);
				all(node);
			});
		});
	}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-tooltip-label"] });
	all(document.body);
}
