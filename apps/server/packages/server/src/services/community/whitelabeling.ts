// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
// The one place with this app's name and pictures.
import type { z } from "zod";
import type { whitelabelingConfigSchema } from "../../db/schema/web-server-settings";

export const BRAND: z.infer<typeof whitelabelingConfigSchema> & {
	maker: string;
	assistant: string;
} = {
	appName: "TheOpenAir Server",
	maker: "Timidlly",
	assistant: "TheOpenAir",
	appDescription:
		"Put your websites, apps and databases on your own server, by Timidlly.",
	logoUrl: "/openair/openair-icon.svg",
	logoLightUrl: "/openair/openair-icon.svg",
	loginLogoUrl: "/openair/openair-icon.svg",
	loginLogoLightUrl: "/openair/openair-icon.svg",
	faviconUrl: "/openair/openair-icon.svg",
	faviconLightUrl: "/openair/openair-icon.svg",
	ogImageUrl: "/openair/openair-icon-512.png",
	customCss: null,
	supportUrl: null,
	docsUrl: null,
	errorPageTitle: null,
	errorPageDescription: null,
	footerText: "by Timidlly",
	passwordResetGuide: null,
	supportEmail: null,
	dualModeBranding: false,
};
export const getPublicWhitelabelingConfig = async () => BRAND;
