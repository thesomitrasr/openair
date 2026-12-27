import type { ImgHTMLAttributes } from "react";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
	src: string;
	fill?: boolean;
	unoptimized?: boolean;
	priority?: boolean;
	quality?: number;
};

export default function Image({ fill, unoptimized: _u, priority: _p, quality: _q, style, ...rest }: Props) {
	const cover = fill
		? { position: "absolute" as const, inset: 0, width: "100%", height: "100%" }
		: {};
	// biome-ignore lint/a11y/useAltText: the caller passes alt
	return <img {...rest} style={{ ...cover, ...style }} />;
}
