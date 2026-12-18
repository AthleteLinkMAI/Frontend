import { drawBeer, makeTextures } from "./beer";
import { drawSwimmer, prepareSwimmer } from "./swimmer";

type Context = CanvasRenderingContext2D;
const cover = 3500;
const fillStart = 1570;
const drain = cover + 2000;
const end = drain + 1320;

function ease(t: number, a: number, b: number) {
	const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
	return x * x * (3 - 2 * x);
}

// Paths use the 640 × 640 photograph's coordinates. The lip is the rotation pivot.
const glass = new Path2D(`
	M224 31 Q252 27 281 31 L287 46 Q289 49 282 51
	C293 106 299 166 303 196 Q303 210 317 225
	Q334 245 335 271 L335 530 Q341 565 334 577
	Q330 588 312 589 Q250 594 185 589 Q163 587 164 568
	L168 527 L168 274 Q168 241 191 218 Q202 209 204 187
	Q209 118 223 51 Q213 48 224 31 Z`);
const cap = new Path2D("M217 32 Q218 14 228 13 Q250 8 276 14 Q286 15 288 33 Q252 19 217 34 Z");

function bottle(c: Context, image: HTMLImageElement, t: number, w: number, h: number, length: number) {
	const enter = ease(t, 0, 670);
	const tip = ease(t, 590, 1340) - ease(t, 2510, 3170);
	const exit = ease(t, 2640, 3210);
	const angle = -0.07 - tip * 1.96 + 0.02 * Math.sin(t * 0.007);
	const x = w + length * (0.32 - 0.62 * enter - 0.74 * tip + exit);
	const y = h * 0.105 + length * (0.09 * (1 - enter) + 0.47 * tip + 0.014 * Math.sin(t * 0.005));
	const scale = length / 560;

	if (t < 3210) {
		c.save();
		c.translate(x, y);
		c.rotate(angle);
		c.scale(scale, scale);
		c.translate(-253, -31);
		c.save();
		c.shadowColor = "#1e0a01a8";
		c.shadowBlur = 23;
		c.shadowOffsetY = 9;
		c.fillStyle = "#381506";
		c.fill(glass);
		c.restore();
		c.save();
		c.clip(glass);
		c.drawImage(image, 0, 0);
		// Dark punt along the base, where hops overlap the bottle in the photo.
		const base = c.createLinearGradient(0, 562, 0, 589);
		base.addColorStop(0, "#21090000");
		base.addColorStop(0.55, "#190801");
		base.addColorStop(1, "#0b0402");
		c.fillStyle = base;
		c.fillRect(160, 562, 190, 32);
		c.restore();
		c.fillStyle = "#310f04";
		c.beginPath();
		c.ellipse(253, 32, 29, 6, 0, 0, Math.PI * 2);
		c.fill();
		c.strokeStyle = "#be762e";
		c.lineWidth = 2;
		c.stroke();
		c.restore();
	}
	// The crown pops free before the neck tips down.
	if (t < 1030) {
		const p = Math.max(0, (t - 550) / 480);
		c.save();
		c.translate(x + length * p * 0.67, y - length * p * (0.65 - 0.37 * p));
		c.rotate(angle + p * 7);
		c.scale(scale, scale);
		c.translate(-253, -31);
		c.globalAlpha = 1 - ease(p, 0.42, 1);
		c.clip(cap);
		c.drawImage(image, 0, 0);
		c.restore();
	}
	return { x, y };
}

function stream(c: Context, t: number, x: number, y: number, length: number, h: number, surface: number) {
	// Equal time intervals spread out vertically as the jet accelerates under gravity.
	const head = (t - 1230) / 430;
	const tail = Math.max(0, (t - 2460) / 430);
	const fall = (s: number) => y + h * (0.15 * s + 0.84 * s * s);
	if (head <= 0 || fall(tail) > surface + 30) return;
	const drift = (s: number) => x - length * (0.18 * s + 0.065 * (1 - Math.exp(-7 * s))
		+ 0.005 * Math.sin(24 * s - t * 0.021) * ease(s, 0, 0.23));
	const radius = (s: number) => length * 0.041 * (1 + 0.072 * Math.cos(20 * s - t * 0.013))
		* (1 - 0.55 * ease(s, 0, 0.85)) * ease(head - s, 0, 0.043) * ease(s - tail + (tail ? 0 : 1), 0, 0.06);
	// Rotate each cross section from the tilted lip to the falling jet.
	function point(s: number, offset: number): [number, number] {
		const angle = 1.12 * Math.exp(-9 * s);
		return [drift(s) + Math.cos(angle) * offset, fall(s) + Math.sin(angle) * offset];
	}
	const last = Math.min(head, 1.1);
	const jet = new Path2D();
	for (const side of [-1, 1]) {
		for (let i = 0; i <= 54; i++) {
			const s = tail + (last - tail) * (side === -1 ? i / 54 : 1 - i / 54);
			jet.lineTo(...point(s, side * radius(s)));
		}
	}
	jet.closePath();
	c.save();
	c.clip(jet);
	const gold = c.createLinearGradient(x, y, x + length * 0.07, y + h * 0.41);
	gold.addColorStop(0, "#a84205");
	gold.addColorStop(0.32, "#f18e02");
	gold.addColorStop(1, "#ffa908");
	c.fillStyle = gold;
	c.fill(jet);
	for (const [offset, color, width] of [
		[-0.89, "#fff6ac", 0.004], [-0.6, "#a9420390", 0.011],
		[0.14, "#fff6ae66", 0.019], [0.56, "#fff9c9cc", 0.003], [0.95, "#a45100", 0.006],
	] as const) {
		c.beginPath();
		for (let i = 0; i <= 60; i++) {
			const s = i / 54;
			c.lineTo(...point(s, radius(s) * (offset + 0.17 * Math.sin(32 * s - t / 40))));
		}
		c.lineWidth = length * width;
		c.strokeStyle = color;
		c.stroke();
	}
	c.fillStyle = "#fff9c695";
	for (let i = 0; i < 145; i++) {
		const s = (i * 0.37 + t / 430) % 1;
		const [px, py] = point(s, Math.sin(i * 83) * radius(s));
		c.fillRect(px, py, 1 + i % 2, 1 + s * (i % 5));
	}
	c.restore();
	if (fall(head) < surface) return;
	const impact = drift((Math.sqrt(0.0225 + 3.36 * Math.max(0, surface - y) / h) - 0.15) / 1.68);
	// Small droplets follow separate parabolic arcs above the foam.
	for (let i = 0; i < 32; i++) {
		const life = (t * 0.003 + i * 0.317) % 1;
		const dx = Math.sin(i * 35) * length * 0.24 * life;
		const dy = length * (0.21 + 0.22 * Math.cos(i * 7)) * life * (1 - life);
		c.fillStyle = i % 3 ? "#fff0c8" : "#ffbc2b";
		c.beginPath();
		c.arc(impact + dx, surface - dy, length * (0.003 + (i % 5) * 0.002) * (1 - life), 0, Math.PI * 2);
		c.fill();
	}
	return impact;
}

let cached: ReturnType<typeof makeTextures>;
export function preparePour() {
	prepareSwimmer();
	return cached ??= makeTextures();
}

export function createPour(c: Context, image: HTMLImageElement) {
	const textures = preparePour();
	const canvas = c.canvas;
	function paint(t: number) {
		const w = canvas.clientWidth;
		const h = canvas.clientHeight;
		if (!w || !h) return;
		const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2_400_000 / (w * h)));
		const width = Math.round(w * ratio), height = Math.round(h * ratio);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		c.setTransform(width / w, 0, 0, height / h, 0, 0);
		c.clearRect(0, 0, w, h);
		const length = Math.min(h * 0.58, w * 0.71);
		const foam = Math.min(112, h * 0.116, w * 0.16);
		const level = ease(t, fillStart, cover) - ease(t, drain, end);
		const surface = h + foam * 0.46 - level * (h + foam * 0.85);
		const mouth = bottle(c, image, t, w, h, length);
		const hit = stream(c, t, mouth.x, mouth.y, length, h, surface);
		if (level > 0) drawBeer(c, textures, t, w, h, foam, surface, hit);
		drawSwimmer(c, textures.bubble, t - (fillStart + cover) / 2, w, h);
	}
	return { paint, cover, end };
}
