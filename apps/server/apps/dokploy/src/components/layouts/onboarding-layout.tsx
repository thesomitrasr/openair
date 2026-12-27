import { Link } from "@tanstack/react-router";
import type React from "react";
import { useWhitelabelingPublic } from "~/utils/hooks/use-whitelabeling";
import { Logo } from "../shared/logo";

interface Props {
	title: React.ReactNode;
	description?: React.ReactNode;
	footer?: React.ReactNode;
	children?: React.ReactNode;
}

export const OnboardingLayout = ({
	title,
	description,
	footer,
	children,
}: Props) => {
	const { config: whitelabeling } = useWhitelabelingPublic();

	return (
		<div className="relative flex min-h-svh w-full flex-col oa-shell overflow-hidden text-foreground">
			<main className="relative flex flex-1 flex-col items-center justify-center gap-8 px-4 py-10 sm:pb-[10vh]">
				<Link
					to="/"
					className="flex flex-col items-center gap-3 text-foreground"
				>
					<Logo
						className="size-10"
						logoUrl={
							whitelabeling?.loginLogoUrl || whitelabeling?.logoUrl || undefined
						}
						logoLightUrl={
							whitelabeling?.loginLogoLightUrl ||
							whitelabeling?.logoLightUrl ||
							undefined
						}
					/>
					<span className="text-xl font-semibold tracking-[-0.02em]">
						{whitelabeling?.appName || "TheOpenAir"}
					</span>
				</Link>
				<div className="auth-card normal-nums w-full max-w-[400px] rounded-xl border border-border bg-card/85 p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.45)] backdrop-blur-md sm:p-8">
					<div className="flex flex-col gap-6">
						<div className="flex flex-col gap-1">
							<h1 className="text-lg font-semibold tracking-[-0.01em] text-foreground">
								{title}
							</h1>
							{description && (
								<p className="text-[13px] text-muted-foreground">
									{description}
								</p>
							)}
						</div>
						{children}
						{footer && (
							<div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted-foreground [&_a]:text-foreground [&_a]:hover:underline [&_button]:text-foreground [&_button]:hover:underline">
								{footer}
							</div>
						)}
					</div>
				</div>
			</main>
			<footer className="relative flex items-center justify-center gap-3 pb-5 text-xs text-muted-foreground">
				<span>by Timidlly</span>
				<a href="/openair/about.html" className="underline underline-offset-3">
					About and licenses
				</a>
			</footer>
		</div>
	);
};

export const AuthError = ({ children }: { children: React.ReactNode }) => (
	<div className="app-error">{children}</div>
);

export const AuthDivider = () => (
	<div className="flex items-center gap-3 text-xs text-muted-foreground/70">
		<div className="h-px flex-1 bg-border" />
		or
		<div className="h-px flex-1 bg-border" />
	</div>
);
