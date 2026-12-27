import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type AiInfo, aiInfo, translateWords } from "@/openair/translate";

const LANGUAGES = ["Hindi", "English", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", "Urdu", "Spanish", "French", "German", "Arabic"];

/** "Translate with AI" under the captions. It says where the words go before anything is sent. */
export function TranslatePanel() {
	const [info, setInfo] = useState<AiInfo | null>(null);
	const [to, setTo] = useState("Hindi");
	const [state, setState] = useState("");
	const stop = useRef<AbortController | null>(null);
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		aiInfo().then(setInfo);
		return () => stop.current?.abort();
	}, []);
	const run = async () => {
		const control = new AbortController();
		stop.current = control;
		setBusy(true);
		setState("Translating...");
		try {
			const r = await translateWords({ to, signal: control.signal, onProgress: (done, all) => setState(`Translating... ${done} of ${all}`) });
			setState(`${r.translated} translated to ${to}.${r.kept ? ` ${r.kept} stayed as they were.` : ""} Undo brings the old words back.`);
		} catch (error) {
			setState(control.signal.aborted ? "Stopped. Nothing changed." : error instanceof Error ? error.message : String(error));
		}
		setBusy(false);
	};
	return (
		<div className="flex flex-col gap-2 border-t pt-4">
			<p className="text-sm font-medium">Translate with AI</p>
			<p className="text-muted-foreground text-xs">{info?.says ?? ""}</p>
			{info?.ready && (
				<div className="flex gap-2">
					<Select value={to} onValueChange={setTo}>
						<SelectTrigger aria-label="Translate to">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{LANGUAGES.map((l) => (
								<SelectItem key={l} value={l}>
									{l}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Button type="button" size="sm" onClick={() => (busy ? stop.current?.abort() : void run())}>
						{busy ? "Stop translating" : "Translate the words"}
					</Button>
				</div>
			)}
			{state && (
				<p role="status" className="text-muted-foreground text-xs">
					{state}
				</p>
			)}
		</div>
	);
}
