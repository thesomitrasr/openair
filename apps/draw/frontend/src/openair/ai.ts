// "Draw with AI": the person writes what they want, their own model answers with an SVG, and it lands as layers they can change.
// The model is set once in TheOpenAir Hub. This app never sees a key, and works the same without a model.
type Info = { ready: boolean; says: string };
type Shared = { aiInfo?(): Promise<Info>; ai?(ask: { system: string; prompt: string; max_tokens?: number; signal?: AbortSignal }, piece?: (text: string) => void): Promise<{ text: string }> };
const shared = () => (window as unknown as { OpenAir?: Shared }).OpenAir;

export const SYSTEM = (width: number, height: number) =>
	`You draw clean vector pictures. Answer with one complete SVG and nothing else: no words before or after, no code fence. Use xmlns="http://www.w3.org/2000/svg" and viewBox="0 0 ${width} ${height}" with width="${width}" height="${height}". Use only path, rect, circle, ellipse, polygon, line, g, linearGradient and radialGradient, with fill and stroke as attributes. No text elements, images, scripts, styles, filters or links. Give each main part a g with an id that names it. Leave the background empty unless one is asked for.`;

/** The SVG inside a model's answer, without anything that is not a drawing. */
export function svgFrom(answer: string): string {
	const found = answer.match(/<svg[\s\S]*<\/svg>/i)?.[0];
	if (!found) throw new Error("The model did not answer with a drawing. Try again, or say it more simply.");
	const page = new DOMParser().parseFromString(found, "image/svg+xml");
	if (page.querySelector("parsererror")) throw new Error("The model's drawing was not finished. Try a simpler one.");
	page.querySelectorAll("script, style, image, foreignObject, a, use[href^='http'], iframe").forEach((element) => element.remove());
	page.querySelectorAll("*").forEach((element) => {
		[...element.attributes].forEach((attribute) => {
			if (/^on|href$/i.test(attribute.name) && !attribute.value.startsWith("#")) element.removeAttribute(attribute.name);
		});
	});
	return new XMLSerializer().serializeToString(page.documentElement);
}

export async function askForDrawing(wish: string, width: number, height: number, piece?: (text: string) => void, signal?: AbortSignal) {
	const openAir = shared();
	if (!openAir?.ai) throw new Error("No AI model is set.");
	const { text } = await openAir.ai({ system: SYSTEM(width, height), prompt: wish, max_tokens: 12000, signal }, piece);
	return svgFrom(text);
}

/** The button at the top and its window. */
export function addAiButton(draw: (svg: string, name: string) => Promise<unknown>, size: () => { width: number; height: number; open: boolean }) {
	const button = document.createElement("button");
	button.className = "ai-button";
	button.textContent = "Draw with AI";
	const box = document.createElement("dialog");
	box.className = "ai-box";
	box.setAttribute("aria-label", "Draw with AI");
	box.innerHTML = `<form method="dialog"><h2>Draw with AI</h2><label>What should it draw?<textarea rows="3" placeholder="A mango tree with a swing, flat style, green and white"></textarea></label><p class="says"></p><p class="state" role="status"></p><div><button type="button" class="quiet">Close</button><button type="button" class="go">Draw it</button></div></form>`;
	document.body.append(button, box);
	const at = <T extends HTMLElement>(selector: string) => box.querySelector<T>(selector)!;
	const words = at<HTMLTextAreaElement>("textarea");
	const go = at<HTMLButtonElement>(".go");
	const status = at(".state");
	let stop: AbortController | undefined;
	// The drawing area listens to every key and press on the page: keep the ones in this window here
	["keydown", "keyup", "pointerdown", "pointerup", "pointermove", "mousedown", "wheel", "paste", "cut", "copy", "beforeinput", "dblclick"].forEach((type) => {
		[box, button].forEach((element) => element.addEventListener(type, (event) => event.stopPropagation()));
	});
	button.addEventListener("click", async () => {
		status.textContent = "";
		at(".says").textContent = "Looking for your AI model...";
		go.disabled = true;
		box.showModal();
		const info = (await shared()?.aiInfo?.()) || { ready: false, says: "No AI model is set. Add one in TheOpenAir Hub, under AI models." };
		at(".says").textContent = info.says;
		go.disabled = !info.ready;
	});
	at(".quiet").addEventListener("click", () => {
		stop?.abort();
		box.close();
	});
	box.addEventListener("cancel", () => stop?.abort());
	go.addEventListener("click", async () => {
		const wish = words.value.trim();
		if (!wish) {
			words.focus();
			return;
		}
		if (!size().open) {
			status.textContent = "Make a new drawing first.";
			return;
		}
		go.disabled = true;
		stop = new AbortController();
		let count = 0;
		status.textContent = "Drawing...";
		try {
			const svg = await askForDrawing(
				wish,
				size().width,
				size().height,
				(text) => {
					count += text.length;
					status.textContent = `Drawing... ${Math.round(count / 100) / 10} KB`;
				},
				stop.signal,
			);
			await draw(svg, wish.slice(0, 40));
			box.close();
			words.value = "";
		} catch (error) {
			status.textContent = stop.signal.aborted ? "Stopped." : error instanceof Error ? error.message : String(error);
		} finally {
			go.disabled = false;
		}
	});
}
