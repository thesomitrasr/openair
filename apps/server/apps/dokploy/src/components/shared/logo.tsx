import { useTheme } from "next-themes";
import { cn } from "~/lib/utils";

interface Props {
	className?: string;
	logoUrl?: string;
	logoLightUrl?: string;
}

export const Logo = ({
	className = "size-14",
	logoUrl,
	logoLightUrl,
}: Props) => {
	const { resolvedTheme: theme, forcedTheme } = useTheme();
	const light = (forcedTheme ?? theme) === "light";

	return (
		<img
			src={(light && logoLightUrl) || logoUrl || "/openair/openair-icon.svg"}
			alt="TheOpenAir Server"
			className={cn(className, "object-contain")}
		/>
	);
};
