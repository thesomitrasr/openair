// What the TheOpenAir assistant can do in the drawing. Everything goes through the editor's own commands, so Undo works.
import { addAiButton } from "/src/openair/ai";
import toolList from "/src/openair/tools.json";
import type { EditorWrapper } from "/wrapper/pkg/graphite_wasm_wrapper";

type Args = Record<string, unknown>;
type Layer = { id: string; name: string; kind: string; selected: boolean; x?: number; y?: number; width?: number; height?: number };
type State = { open: boolean; name?: string; layers?: Layer[]; fonts?: string[] };
type Shared = {
	connected: boolean;
	connect(app: string, tools: Record<string, (args: Args) => unknown>): void;
	file(name: string): Promise<File>;
	save(name: string, blob: Blob): Promise<string>;
	onOpen(run: (file: File) => unknown): Promise<unknown>;
};
const shared = () => (window as unknown as { OpenAir?: Shared }).OpenAir;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Set while an export for the assistant is under way, so the file goes to the shared folder and not to a download. */
let catchFile: ((name: string, blob: Blob) => void) | undefined;
export function caught(name: string, blob: Blob): boolean {
	if (!catchFile) return false;
	catchFile(name, blob);
	return true;
}

export function connectAssistant(editor: EditorWrapper) {
	const state = (): State => JSON.parse(editor.openairState());
	const run = (command: Args) => editor.openairRun(JSON.stringify(command));
	const text = (args: Args, key: string) => (args[key] === undefined || args[key] === null || args[key] === "" ? undefined : String(args[key]));
	const num = (args: Args, key: string) => {
		if (args[key] === undefined || args[key] === null || args[key] === "") return undefined;
		const value = Number(args[key]);
		if (!Number.isFinite(value)) throw new Error(`"${key}" has to be a number.`);
		return value;
	};
	const ids = (args: Args) => (Array.isArray(args.layers) ? args.layers : [args.layers ?? args.layer]).filter((id) => id !== undefined && id !== null).map(String);
	const color = (value: string | undefined) => {
		if (value !== undefined && !/^(none|#[0-9a-f]{6}([0-9a-f]{2})?)$/i.test(value)) throw new Error(`"${value}" is not a color. Use one like #019961, or none.`);
		return value;
	};
	const attribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

	const settle = async (ready: (state: State) => unknown = () => true) => {
		let now = state();
		for (let i = 0; i < 60; i += 1) {
			await wait(100);
			now = state();
			if (ready(now)) return now;
		}
		return now;
	};
	const need = () => {
		if (!state().open) throw new Error("No drawing is open. Use new_drawing or open_file first.");
	};
	const describe = (now = state()) => {
		if (!now.open) return "No drawing is open. Use new_drawing or open_file.";
		const { fonts, ...rest } = now;
		return { ...rest, layers: rest.layers?.slice(0, 200), more_layers: Math.max(0, (rest.layers?.length || 0) - 200) || undefined, fonts: fonts?.length };
	};
	const made = async (id: string | undefined, what: string) => {
		const now = await settle((s) => s.layers?.some((layer) => layer.id === id && layer.width));
		const layer = now.layers?.find((l) => l.id === id);
		if (!layer) throw new Error(`The ${what} did not land in the drawing.`);
		return { added: layer.name, layer: layer.id, x: layer.x, y: layer.y, width: layer.width, height: layer.height };
	};
	const svg = async (body: string, name: string, x = 0, y = 0) => {
		need();
		return made(run({ do: "svg", svg: body, name, x, y }), "picture");
	};
	const paint = (args: Args, fill: string) => {
		const stroke = color(text(args, "stroke"));
		const width = num(args, "stroke_width");
		return `fill="${color(text(args, "fill")) ?? fill}"${stroke || width ? ` stroke="${stroke ?? "#000000"}" stroke-width="${width ?? 2}"` : ""}`;
	};

	const put = async (file: File) => {
		const bytes = new Uint8Array(await file.arrayBuffer());
		const before = new Set(state().layers?.map((layer) => layer.id));
		editor.ingestPicked(file.name, file.type, bytes, "Import");
		const now = await settle((s) => s.layers?.some((layer) => !before.has(layer.id) && layer.width));
		const layer = now.layers?.find((l) => !before.has(l.id));
		if (!layer) throw new Error("That file could not be added. SVG, PNG, JPG and WebP work.");
		return { added: layer.name, layer: layer.id, width: layer.width, height: layer.height };
	};
	const open = async (file: File) => {
		const count = () => (state() as State & { drawings: number }).drawings;
		const before = count();
		editor.ingestPicked(file.name, file.type, new Uint8Array(await file.arrayBuffer()), "OpenUnique");
		await settle(() => count() > before);
		if (count() <= before) throw new Error("That file could not be opened. Saved drawings, SVG, PNG, JPG and WebP work.");
		await wait(400);
		return describe();
	};
	/** Runs a command and answers once the drawing has been worked out again. */
	const change =
		(command: (args: Args) => Args, done: (args: Args, layer: Layer) => boolean = () => true) =>
		async (args: Args) => {
			need();
			for (let i = 0; ; i += 1) {
				try {
					run(command(args));
					break;
				} catch (error) {
					if (i >= 30 || !/no size yet/.test(String(error))) throw error;
					await wait(150);
				}
			}
			await wait(250);
			let last = "";
			const wanted = ids(args);
			await settle((s) => {
				const now = JSON.stringify(s);
				const steady = now === last;
				last = now;
				return steady && (s.layers || []).filter((layer) => wanted.includes(layer.id)).every((layer) => done(args, layer));
			});
			return describe();
		};
	const near = (a: number | undefined, b: number | undefined) => b === undefined || (a !== undefined && Math.abs(a - b) < 0.6);

	const point = (cx: number, cy: number, rx: number, ry: number, angle: number) => `${(cx + rx * Math.sin(angle)).toFixed(2)},${(cy - ry * Math.cos(angle)).toFixed(2)}`;
	const shape = (args: Args) => {
		const [x, y, w, h] = ["x", "y", "width", "height"].map((key) => {
			const value = num(args, key);
			if (value === undefined) throw new Error(`Say the ${key}.`);
			return value;
		});
		const sides = Math.max(3, Math.min(60, Math.round(num(args, "sides") ?? (args.shape === "star" ? 5 : 6))));
		const line = `fill="none" stroke="${color(text(args, "stroke")) ?? color(text(args, "fill")) ?? "#000000"}" stroke-width="${num(args, "stroke_width") ?? 4}" stroke-linecap="round" stroke-linejoin="round"`;
		const style = paint(args, "#019961");
		switch (args.shape) {
			case "rectangle":
				return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${num(args, "corners") ?? 0}" ${style}/>`;
			case "ellipse":
				return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" ${style}/>`;
			case "triangle":
				return `<path d="M${x + w / 2} ${y} L${x + w} ${y + h} L${x} ${y + h} Z" ${style}/>`;
			case "polygon":
				return `<polygon points="${Array.from({ length: sides }, (_, i) => point(x + w / 2, y + h / 2, w / 2, h / 2, (i * 2 * Math.PI) / sides)).join(" ")}" ${style}/>`;
			case "star":
				return `<polygon points="${Array.from({ length: sides * 2 }, (_, i) => point(x + w / 2, y + h / 2, (w / 2) * (i % 2 ? 0.42 : 1), (h / 2) * (i % 2 ? 0.42 : 1), (i * Math.PI) / sides)).join(" ")}" ${style}/>`;
			case "heart":
				return `<path d="M${x + w / 2} ${y + h} C${x - w * 0.35} ${y + h * 0.42} ${x + w * 0.12} ${y - h * 0.24} ${x + w / 2} ${y + h * 0.24} C${x + w * 0.88} ${y - h * 0.24} ${x + w * 1.35} ${y + h * 0.42} ${x + w / 2} ${y + h} Z" ${style}/>`;
			case "line":
				return `<path d="M${x} ${y} L${x + w} ${y + h}" ${line}/>`;
			case "arrow": {
				const angle = Math.atan2(h, w);
				const head = Math.min(40, Math.hypot(w, h) * 0.3);
				const tip = (turn: number) => `${(x + w - head * Math.cos(angle + turn)).toFixed(2)} ${(y + h - head * Math.sin(angle + turn)).toFixed(2)}`;
				return `<path d="M${x} ${y} L${x + w} ${y + h} M${tip(0.5)} L${x + w} ${y + h} L${tip(-0.5)}" ${line}/>`;
			}
			default:
				throw new Error("Use rectangle, ellipse, triangle, star, polygon, line, arrow or heart.");
		}
	};
	const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

	const tools: Record<string, (args: Args) => unknown> = {
		new_drawing: async (args) => {
			const [width, height] = [Math.round(num(args, "width") ?? 0), Math.round(num(args, "height") ?? 0)];
			if (width < 0 || height < 0 || width > 20000 || height > 20000) throw new Error("A page can be up to 20000 pixels wide and high.");
			const drawings = () => (state() as State & { drawings: number }).drawings;
			const before = drawings();
			run({ do: "new", name: text(args, "name") ?? "Untitled drawing", width, height });
			await settle((s) => drawings() > before && s.layers?.length);
			return describe();
		},
		get_state: () => describe(),
		list_fonts: async () => {
			need();
			return (await settle((s) => s.fonts?.length)).fonts;
		},
		open_file: async (args) => open(await shared()!.file(String(args.file))),
		add_picture: async (args) => {
			need();
			return put(await shared()!.file(String(args.file)));
		},
		add_shape: (args) => svg(wrap(shape(args)), text(args, "name") ?? String(args.shape).replace(/^./, (c) => c.toUpperCase())),
		add_path: (args) => {
			if (!/^[\s\d.,+\-eEMmZzLlHhVvCcSsQqTtAa]+$/.test(String(args.d))) throw new Error("That is not SVG path data.");
			return svg(wrap(`<path d="${attribute(String(args.d))}" ${paint(args, "none")}/>`), text(args, "name") ?? "Path");
		},
		add_svg: (args) => {
			const body = String(args.svg);
			if (new DOMParser().parseFromString(body, "image/svg+xml").querySelector("parsererror") || !/<svg[\s>]/.test(body)) throw new Error("That is not a complete SVG.");
			return svg(body, text(args, "name") ?? "Picture", num(args, "x") ?? 0, num(args, "y") ?? 0);
		},
		add_text: async (args) => {
			need();
			await settle((s) => s.fonts?.length);
			const words = String(args.text);
			const font = text(args, "font") ?? (/[\u0900-\u097f]/.test(words) ? "Poppins" : "Lato");
			const id = run({
				do: "text",
				text: words,
				x: num(args, "x") ?? 0,
				y: num(args, "y") ?? 0,
				size: num(args, "size") ?? 48,
				font,
				style: args.bold ? "Bold (700)" : "Regular (400)",
				color: color(text(args, "color")) ?? "#000000",
				name: text(args, "name"),
			});
			return made(id, "text");
		},
		set_style: change((args) => ({
			do: "style",
			ids: ids(args),
			fill: color(text(args, "fill")),
			stroke: color(text(args, "stroke")),
			stroke_width: num(args, "stroke_width"),
			opacity: num(args, "opacity"),
		})),
		place: change((args) => ({ do: "place", ids: ids(args), x: num(args, "x"), y: num(args, "y"), width: num(args, "width"), height: num(args, "height"), rotate: num(args, "rotate") }), (args, layer) =>
			num(args, "rotate") ? layer.width !== undefined : near(layer.x, num(args, "x")) && near(layer.y, num(args, "y")) && near(layer.width, num(args, "width")) && near(layer.height, num(args, "height"))),
		select: change((args) => ({ do: "select", ids: ids(args) })),
		rename_layer: change((args) => ({ do: "rename", id: String(args.layer), name: String(args.name) })),
		hide_or_show: change((args) => ({ do: "show", ids: ids(args) })),
		order: change((args) => ({ do: "order", ids: ids(args), to: args.to })),
		align: change((args) => ({ do: "align", ids: ids(args), to: args.to })),
		group: change((args) => ({ do: "group", ids: ids(args) })),
		duplicate: change((args) => ({ do: "duplicate", ids: ids(args) })),
		delete_layers: change((args) => ({ do: "delete", ids: ids(args) })),
		undo: change(() => ({ do: "undo" })),
		redo: change(() => ({ do: "redo" })),
		fit_view: change(() => ({ do: "fit" })),
		export: async (args) => {
			need();
			const format = String(args.format).toLowerCase().replace("jpeg", "jpg");
			const name = (text(args, "name") ?? state().name ?? "Drawing").replace(/\.(png|jpe?g|webp|svg|pdf)$/i, "");
			if (catchFile) throw new Error("Another export is still running.");
			try {
				const blob = await new Promise<Blob>((resolve, reject) => {
					catchFile = (_, file) => resolve(file);
					setTimeout(() => reject(new Error("The export took too long.")), 60000);
					run({ do: "export", name, format, scale: Math.max(0.1, Math.min(8, num(args, "scale") ?? 1)), only: args.only_selected ? "selection" : undefined });
				});
				const saved = await shared()!.save(`${name}.${format}`, blob);
				return { saved, size: `${Math.max(1, Math.round(blob.size / 1024))} KB` };
			} finally {
				catchFile = undefined;
			}
		},
	};
	run({ do: "fonts" });
	const missing = toolList.filter((tool) => !tools[tool.name]);
	if (missing.length) throw new Error(`No code for ${missing.map((tool) => tool.name).join(", ")}`);
	shared()?.connect("draw", tools);
	shared()?.onOpen(open);

	const page = () => {
		const now = state();
		const sheet = now.layers?.find((layer) => layer.kind === "page");
		return { open: now.open, width: Math.round(sheet?.width || 1000), height: Math.round(sheet?.height || 1000) };
	};
	const panels = document.createElement("button");
	panels.className = "panels-button";
	panels.textContent = "Layers and colors";
	panels.addEventListener("pointerdown", (event) => event.stopPropagation());
	panels.addEventListener("click", () => {
		panels.textContent = document.body.classList.toggle("panels-open") ? "Close" : "Layers and colors";
	});
	document.body.append(panels);
	addAiButton((picture, name) => svg(picture, name), page);
}
