// Small stand-ins for the parts of Next.js that the editor uses, so the app is plain files with no server.
import type { AnchorHTMLAttributes } from "react";

export default function Link({
	href,
	...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
	return <a href={href.startsWith("/") ? `#${href}` : href} {...rest} />;
}
