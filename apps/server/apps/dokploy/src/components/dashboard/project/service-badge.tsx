import { ServiceTypeIcon } from "~/components/shared/service-type-icon";
import { cn } from "~/lib/utils";
import type { CanvasService } from "./services";

const TINT = {
	application:
		"text-emerald-600 dark:text-emerald-400 bg-emerald-600/15 dark:bg-emerald-400/15 ring-emerald-600/45 dark:ring-emerald-400/45",
	compose: "text-emerald-700 dark:text-emerald-300 bg-emerald-600/15 dark:bg-emerald-300/15 ring-emerald-600/45 dark:ring-emerald-300/45",
	database: "text-emerald-400 bg-emerald-400/15 ring-emerald-400/45",
};

export const ServiceBadge = ({
	service,
	className,
}: {
	service: Pick<CanvasService, "type" | "icon">;
	className?: string;
}) => (
	<span
		className={cn(
			"flex size-8 flex-none items-center justify-center ring-1 ring-inset rounded-md",
			service.type === "application" || service.type === "compose"
				? TINT[service.type]
				: TINT.database,
			className,
		)}
	>
		<ServiceTypeIcon
			type={service.type}
			icon={service.icon}
			className="size-4"
		/>
	</span>
);
