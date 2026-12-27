// What the TheOpenAir assistant can do in the editor. Every change goes through the editor's own commands, so Undo works.
import { EditorCore } from "@/core";
import { processMediaAssets } from "@/media/processing";
import { insertCaptionChunksAsTextTrack } from "@/subtitles/insert";
import { parseSubtitleFile } from "@/subtitles/parse";
import type { TimelineElement, TimelineTrack } from "@/timeline";
import { DEFAULTS } from "@/timeline/defaults";
import { toElementDurationTicks } from "@/timeline/creation";
import { buildElementFromMedia, buildTextElement } from "@/timeline/element-utils";
import { mediaTimeFromSeconds, mediaTimeToSeconds, type MediaTime } from "@/wasm";
import { BRAND } from "@/brand";
import { translateWords } from "@/openair/translate";
import type { ExportFormat, ExportQuality } from "@/export";

type Args = Record<string, unknown>;
interface Shared {
	connected: boolean;
	connect(app: string, tools: Record<string, (a: Args) => unknown>): void;
	file(name: string): Promise<File>;
	save(name: string, blob: Blob): Promise<string>;
	onOpen(run: (file: File) => unknown): Promise<unknown>;
}
const shared = () => (window as unknown as { OpenAir?: Shared }).OpenAir;
const editor = () => EditorCore.getInstance();

const SHAPES = {
	wide: { width: 1920, height: 1080 },
	tall: { width: 1080, height: 1920 },
	square: { width: 1080, height: 1080 },
};
const sec = (t: MediaTime) => Math.round(mediaTimeToSeconds({ time: t }) * 100) / 100;
const ticks = (s: number) => mediaTimeFromSeconds({ seconds: s });
const num = (a: Args, k: string): number | undefined => {
	if (a[k] === undefined || a[k] === null) return undefined;
	const n = Number(a[k]);
	if (!Number.isFinite(n)) throw new Error(`"${k}" has to be a number.`);
	return n;
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function project() {
	const p = editor().project.getActiveOrNull();
	if (!p) throw new Error("No video is open. Use new_project or open_project first.");
	return p;
}
function clips(): { track: TimelineTrack; el: TimelineElement }[] {
	const t = editor().scenes.getActiveScene().tracks;
	return [t.main, ...t.overlay, ...t.audio].flatMap((track) =>
		[...track.elements].sort((a, b) => a.startTime - b.startTime).map((el) => ({ track, el })),
	);
}
function clip(a: Args) {
	project();
	const n = num(a, "clip") ?? 0;
	const c = clips()[n - 1];
	if (!c) throw new Error(`There is no clip ${n}. Use get_project to see the numbers.`);
	return c;
}
const ref = (c: { track: TimelineTrack; el: TimelineElement }) => ({ trackId: c.track.id, elementId: c.el.id });
const patch = (c: { track: TimelineTrack; el: TimelineElement }, p: Partial<TimelineElement>) =>
	editor().timeline.updateElements({ updates: [{ ...ref(c), patch: p }] });

/** Opens the editor on a video and waits until it is ready. */
async function show(id: string) {
	window.location.hash = `/editor/${id}`;
	for (let i = 0; i < 100; i++) {
		await wait(100);
		if (editor().project.getActiveOrNull()?.metadata.id === id && !editor().project.getIsLoading() && !editor().media.isLoadingMedia() && document.querySelector("[data-openair-ready]")) return;
	}
	throw new Error("The video did not open in time.");
}

const describe = () => {
	const p = project();
	return {
		name: p.metadata.name,
		width: p.settings.canvasSize.width,
		height: p.settings.canvasSize.height,
		length: sec(editor().timeline.getTotalDuration()),
		at: sec(editor().playback.getCurrentTime()),
		playing: editor().playback.getIsPlaying(),
		clips: clips().map(({ track, el }, i) => ({
			clip: i + 1,
			track: track.name || track.type,
			type: el.type,
			name: el.name,
			...(el.type === "text" && { text: el.params.content }),
			start: sec(el.startTime),
			length: sec(el.duration),
		})),
		media: editor().media.getAssets().map((m) => m.name),
	};
};

export const tools: Record<string, (a: Args) => unknown> = {
	get_project: describe,
	list_projects: async () => {
		await editor().project.loadAllProjects();
		return editor()
			.project.getFilteredAndSortedProjects({ searchQuery: "", sortOption: "updatedAt-desc" })
			.map((p) => ({ name: p.name, seconds: sec(p.duration as MediaTime) }));
	},
	new_project: async (a) => {
		const shape = SHAPES[(a.shape as keyof typeof SHAPES) ?? "wide"];
		if (!shape) throw new Error("The shape can be wide, tall or square.");
		if (editor().project.getActiveOrNull()) await editor().project.prepareExit();
		const id = await editor().project.createNewProject({ name: String(a.name || "New video") });
		await editor().project.updateSettings({ settings: { canvasSize: shape }, pushHistory: false });
		await editor().project.saveCurrentProject();
		await show(id);
		return describe();
	},
	open_project: async (a) => {
		await editor().project.loadAllProjects();
		const want = String(a.name).trim().toLowerCase();
		const p = editor()
			.project.getFilteredAndSortedProjects({ searchQuery: "", sortOption: "updatedAt-desc" })
			.find((x) => x.name.toLowerCase() === want);
		if (!p) throw new Error(`There is no video called ${a.name}. Use list_projects.`);
		if (editor().project.getActiveOrNull()) await editor().project.prepareExit();
		await show(p.id);
		return describe();
	},
	add_media: async (a) => {
		const id = project().metadata.id;
		const names = ([] as unknown[]).concat(a.files ?? []).map(String);
		if (!names.length) throw new Error("Which files?");
		const files: File[] = [];
		for (const n of names) files.push(await (shared() as Shared).file(n));
		return addFiles(files, id, a.on_timeline !== false, num(a, "start"));
	},
	add_text: (a) => {
		const h = project().settings.canvasSize.height;
		const place = (a.place as string) ?? "middle";
		const y = { top: -0.36, middle: 0, bottom: 0.36 }[place] ?? 0;
		const text = String(a.text);
		editor().timeline.insertElement({
			element: buildTextElement({
				raw: {
					...DEFAULTS.text.element,
					name: text.slice(0, 40),
					duration: ticks(num(a, "length") ?? 5),
					params: { ...DEFAULTS.text.element.params, content: text, fontSize: num(a, "size") ?? 15, color: String(a.color ?? "#ffffff"), "transform.positionY": Math.round(y * h) },
				},
				startTime: ticks(num(a, "start") ?? sec(editor().playback.getCurrentTime())),
			}),
			placement: { mode: "auto" },
		});
		return describe();
	},
	add_subtitles: async (a) => {
		project();
		const f = await (shared() as Shared).file(String(a.file));
		const r = parseSubtitleFile({ fileName: f.name, input: await f.text() });
		if (!r.captions.length) throw new Error("I found no subtitles in that file.");
		insertCaptionChunksAsTextTrack({ editor: editor(), captions: r.captions });
		return `Added ${r.captions.length} subtitles.`;
	},
	split: (a) => {
		project();
		const at = num(a, "at") as number;
		const list = (a.clip === undefined ? clips() : [clip(a)]).filter(({ el }) => sec(el.startTime) < at && sec(el.startTime) + sec(el.duration) > at);
		if (!list.length) throw new Error(`Nothing is at ${at} seconds to cut.`);
		editor().timeline.splitElements({ elements: list.map(ref), splitTime: ticks(at) });
		return describe();
	},
	delete_clip: (a) => {
		const c = clip(a);
		const later = c.track.elements.filter((e) => e.startTime > c.el.startTime);
		editor().timeline.deleteElements({ elements: [ref(c)] });
		if (a.close_gap && later.length)
			editor().timeline.updateElements({ updates: later.map((e) => ({ trackId: c.track.id, elementId: e.id, patch: { startTime: ticks(Math.max(0, sec(e.startTime) - sec(c.el.duration))) } })) });
		return describe();
	},
	trim_clip: (a) => {
		const c = clip(a);
		const s = Math.max(0, num(a, "cut_start") ?? 0);
		const e = Math.max(0, num(a, "cut_end") ?? 0);
		const left = sec(c.el.duration) - s - e;
		if (left < 0.05) throw new Error("That would leave nothing of the clip.");
		const rate = ("retime" in c.el && c.el.retime?.rate) || 1;
		patch(c, { trimStart: ticks(sec(c.el.trimStart) + s * rate), trimEnd: ticks(sec(c.el.trimEnd) + e * rate), startTime: ticks(sec(c.el.startTime) + s), duration: ticks(left) });
		return describe();
	},
	move_clip: (a) => {
		const c = clip(a);
		const start = Math.max(0, num(a, "start") as number);
		const end = start + sec(c.el.duration);
		const hit = c.track.elements.find((e) => e.id !== c.el.id && sec(e.startTime) < end - 0.01 && sec(e.startTime) + sec(e.duration) > start + 0.01);
		if (hit) throw new Error(`"${hit.name}" is already there on that track, from ${sec(hit.startTime)} to ${sec(hit.startTime) + sec(hit.duration)} seconds.`);
		patch(c, { startTime: ticks(start) });
		return describe();
	},
	change_clip: (a) => {
		const c = clip(a);
		const p: Record<string, string | number | boolean> = { ...c.el.params };
		const set = (arg: string, keys: string[], f: (n: number) => number = (n) => n) => {
			const n = num(a, arg);
			if (n === undefined) return;
			if (!(keys[0] in p) && arg !== "volume") throw new Error(`This kind of clip has no ${arg}.`);
			for (const k of keys) p[k] = f(n);
		};
		if (a.volume !== undefined && c.el.type !== "audio" && c.el.type !== "video") throw new Error("This clip has no sound.");
		// The editor keeps loudness in decibels.
		set("volume", ["volume"], (n) => (n <= 0 ? -60 : Math.max(-60, Math.min(20, 20 * Math.log10(n / 100)))));
		if (a.volume !== undefined) p.muted = Number(a.volume) <= 0;
		set("opacity", ["opacity"], (n) => Math.max(0, Math.min(1, n / 100)));
		set("size", ["transform.scaleX", "transform.scaleY"], (n) => n / 100);
		set("x", ["transform.positionX"]);
		set("y", ["transform.positionY"]);
		set("turn", ["transform.rotate"]);
		for (const [arg, k] of [["text", "content"], ["color", "color"]] as const)
			if (a[arg] !== undefined) {
				if (c.el.type !== "text") throw new Error("Only text clips have words and a color.");
				p[k] = String(a[arg]);
			}
		patch(c, { params: p } as Partial<TimelineElement>);
		return describe();
	},
	translate_words: async (a) => {
		project();
		const r = await translateWords({ to: String(a.to ?? "") });
		return { ...r, ...describe() };
	},
	set_shape: async (a) => {
		project();
		const s = SHAPES[a.shape as keyof typeof SHAPES];
		if (!s) throw new Error("The shape can be wide, tall or square.");
		await editor().project.updateSettings({ settings: { canvasSize: s } });
		return describe();
	},
	play: (a) => {
		project();
		if (a.on) editor().playback.play();
		else editor().playback.pause();
		return a.on ? "Playing" : "Paused";
	},
	seek: (a) => {
		project();
		editor().playback.seek({ time: ticks(Math.max(0, num(a, "to") as number)) });
		return `At ${sec(editor().playback.getCurrentTime())} seconds`;
	},
	undo: () => {
		project();
		editor().command.undo();
		return describe();
	},
	redo: () => {
		project();
		editor().command.redo();
		return describe();
	},
	export_video: async (a) => {
		const p = project();
		if (editor().timeline.getTotalDuration() <= 0) throw new Error("The video is empty. Add something first.");
		const format = (a.format as ExportFormat) ?? "mp4";
		const r = await editor().project.export({ options: { format, quality: (a.quality as ExportQuality) ?? "high", fps: p.settings.fps, includeAudio: true } });
		editor().project.clearExportState();
		if (!r.success || !r.buffer) throw new Error(r.cancelled ? "The export was stopped." : r.error || "The export failed.");
		const name = `${String(a.save_as || p.metadata.name).replace(/\.(mp4|webm)$/i, "")}.${format}`;
		const saved = await (shared() as Shared).save(name, new Blob([r.buffer], { type: `video/${format}` }));
		return `Saved ${saved} (${Math.round(r.buffer.byteLength / 1024)} KB)`;
	},
};

async function addFiles(files: File[], projectId: string, onTimeline: boolean, start?: number) {
	const done = await processMediaAssets({ files });
	if (!done.length) throw new Error("Those files can't be used here.");
	for (const asset of done) {
		await editor().media.addMediaAsset({ projectId, asset });
		const saved = editor().media.getAssets().findLast((m) => m.name === asset.name);
		if (!onTimeline || !saved) continue;
		const song = saved.type === "audio";
		const end = editor().scenes.getActiveScene().tracks.main.elements.reduce((m, e) => Math.max(m, sec(e.startTime) + sec(e.duration)), 0);
		editor().timeline.insertElement({
			element: buildElementFromMedia({ mediaId: saved.id, mediaType: saved.type, name: saved.name, duration: toElementDurationTicks({ seconds: saved.duration }), startTime: ticks(start ?? (song ? 0 : end)) }),
			placement: song || start !== undefined ? { mode: "auto" } : { mode: "explicit", trackId: editor().scenes.getActiveScene().tracks.main.id },
		});
	}
	return describe();
}

export function connectAssistant() {
	const o = shared();
	(window as unknown as { OpenAirApp: unknown }).OpenAirApp = { call: (n: string, a: Args = {}) => tools[n](a) };
	if (!o) return;
	o.connect(BRAND.slug, tools);
	o.onOpen(async (file) => {
		await tools.new_project({ name: file.name.replace(/\.[^.]+$/, "") });
		await addFiles([file], project().metadata.id, true);
	}).catch(() => {});
}
