import { createRoot } from "react-dom/client";
import { ThemeProvider } from "next-themes";
import "./app/globals.css";
import "./openair-theme.css";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { usePathname } from "next/navigation";
import ProjectsPage from "@/app/projects/page";
import Editor from "@/app/editor/[project_id]/page";
import { BRAND } from "@/brand";
import { connectAssistant } from "@/openair/assistant";
import { keepNames } from "@/openair/names";

document.title = BRAND.name;

function App() {
	const path = usePathname();
	const id = path.startsWith("/editor/") ? path.split("/")[2] : null;
	return id ? <Editor key={id} /> : <ProjectsPage />;
}

createRoot(document.getElementById("root") as HTMLElement).render(
	<ThemeProvider attribute="class" defaultTheme="system" disableTransitionOnChange>
		<TooltipProvider>
			<Toaster />
			<App />
		</TooltipProvider>
	</ThemeProvider>,
);

connectAssistant();
keepNames();
