type Context = CanvasRenderingContext2D;

function tile(size: number) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = size;
	return canvas.getContext("2d");
}

function circle(c: Context, x: number, y: number, r: number, color: string) {
	c.fillStyle = color;
	c.beginPath();
	c.arc(x, y, r, 0, Math.PI * 2);
	c.fill();
}

// Cache the small cells and highlights. Only the large bubbles and surface move individually.
export function makeTextures() {
	const foam = tile(384);
	const mist = tile(384);
	const bubble = tile(48);
	for (let i = 0; i < 14500; i++) {
		const x = Math.random() * 384, y = Math.random() * 384;
		const r = 0.3 + Math.pow(Math.random(), 5) * 3.3;
		circle(foam, x, y, r, "#a0622536");
		circle(foam, x, y + r * 0.35, r * 0.85, "#fffef4d4");
		if (i < 2700) circle(mist, x, y, r * 0.36, i % 4 ? "#fff6be73" : "#c0470144");
	}
	const lens = bubble.createRadialGradient(25, 28, 1, 24, 24, 23);
	lens.addColorStop(0, "#ffb31508");
	lens.addColorStop(0.65, "#fca92c20");
	lens.addColorStop(0.84, "#a5450080");
	lens.addColorStop(0.91, "#fffad694");
	lens.addColorStop(1, "#ffdb7500");
	bubble.fillStyle = lens;
	bubble.fillRect(0, 0, 48, 48);
	circle(bubble, 15, 13, 4, "#fffbe1");
	circle(bubble, 23, 10, 2, "#fffefa90");
	bubble.strokeStyle = "#fffee6b8";
	bubble.lineWidth = 3;
	bubble.beginPath();
	bubble.arc(24, 24, 16, 0.39, 1.65);
	bubble.stroke();

	const bubbles = Array.from({ length: 950 }, () => ({
		x: Math.random(), y: Math.random(), size: Math.random() ** 3,
		phase: Math.random() * 6.28, speed: 0.045 + Math.random() * 0.16,
	}));
	return { bubbles, foam: foam.canvas, mist: mist.canvas, bubble: bubble.canvas };
}

function texture(c: Context, image: HTMLCanvasElement, w: number, top: number, bottom: number, offset: number) {
	const step = image.width;
	for (let y = top - offset % step; y < bottom; y += step)
		for (let x = 0; x < w; x += step) c.drawImage(image, x, y);
}

export function drawBeer(c: Context, textures: ReturnType<typeof makeTextures>, t: number,
	w: number, h: number, foam: number, surface: number, hit?: number) {
	const time = t / 1000;
	const wave = (x: number) => {
		const phase = x / Math.min(w, 1200) * Math.PI * 2;
		const splash = hit === undefined ? 0 : Math.exp(-(((x - hit) / foam) ** 2)) * 0.24;
		return surface + foam * (
			0.115 * Math.sin(phase * 1.4 + time * 4.7) +
			0.068 * Math.sin(phase * 3.1 - time * 6) +
			0.025 * Math.sin(phase * 7.7 + time * 8) - splash);
	};
	function edge(depth: number) {
		const path = new Path2D();
		path.moveTo(-2, h + 2);
		for (let x = -2; x < w + 9; x += 6) {
			const curl = 0.086 * Math.sin(x / 47 - time * 3) + 0.034 * Math.sin(x / 10 + time * 4);
			path.lineTo(x, wave(x) + foam * depth * (1 + curl));
		}
		path.lineTo(w + 9, h + 2);
		path.closePath();
		return path;
	}

	const crown = edge(0);
	c.fillStyle = "#ffcd71";
	c.fill(crown);
	// A backlit amber body, with darker glass edges and a denser band below the head.
	c.save();
	c.clip(edge(0.65));
	const gold = c.createLinearGradient(0, 0, w, 0);
	gold.addColorStop(0, "#bf5101");
	gold.addColorStop(0.09, "#ec8405");
	gold.addColorStop(0.3, "#ffa30a");
	gold.addColorStop(0.59, "#ffbc12");
	gold.addColorStop(0.86, "#f58d03");
	gold.addColorStop(1, "#c45801");
	c.fillStyle = gold;
	c.fillRect(0, 0, w, h);
	const light = c.createRadialGradient(w * (0.46 + 0.04 * Math.sin(time * 2)), surface + h * 0.46, 0,
		w * 0.5, surface + h * 0.6, Math.max(w, h) * 0.64);
	light.addColorStop(0, "#ffe44cbf");
	light.addColorStop(0.55, "#ffb90030");
	light.addColorStop(1, "#9931004a");
	c.fillStyle = light;
	c.fillRect(0, 0, w, h);
	const shade = c.createLinearGradient(0, surface + foam * 0.8, 0, surface + h * 0.48);
	shade.addColorStop(0, "#ba4600b3");
	shade.addColorStop(0.4, "#f9980020");
	shade.addColorStop(1, "#ffb10000");
	c.fillStyle = shade;
	c.fillRect(0, 0, w, h);
	texture(c, textures.mist, w, 0, h, time * 42);
	const count = Math.min(textures.bubbles.length, Math.ceil(w * h / 1350));
	for (let i = 0; i < count; i++) {
		const b = textures.bubbles[i];
		const y = h + 20 - ((b.y + time * (b.speed + b.size * 0.14)) % 1) * (h + 50);
		if (y < surface + foam * 0.58) continue;
		const x = b.x * w + Math.sin(time * 5 + b.phase + y / 40) * (2 + 5 * b.size);
		const d = (3 + b.size * 17) * Math.min(1, h / 580);
		c.drawImage(textures.bubble, x, y, d, d);
	}
	c.restore();

	// Scalloped froth with a separate moving meniscus and pockets along the bottom edge.
	const rim = edge(1);
	const cream = c.createLinearGradient(0, surface, 0, surface + foam * 1.22);
	cream.addColorStop(0, "#fffef5");
	cream.addColorStop(0.45, "#fff5db");
	cream.addColorStop(0.78, "#ffe4af");
	cream.addColorStop(1, "#f6b85f");
	c.save();
	const head = new Path2D(crown);
	head.addPath(rim);
	c.clip(head, "evenodd");
	c.fillStyle = cream;
	c.fillRect(0, 0, w, h);
	texture(c, textures.foam, w, surface - foam, surface + foam * 1.65, 16 * time);
	c.restore();
	for (let x = 0; x < w + 5; x += 4) {
		const grain = 0.5 + 0.5 * Math.sin(x * 32.7 + Math.sin(x * 15.33) * 7);
		const r = 2.2 + 0.071 * foam * grain * (1 + 0.3 * Math.sin(x / 8 + time * 3));
		const y = wave(x);
		circle(c, x, y, r, "#fffdf3");
		circle(c, x, y + foam * (0.97 + 0.086 * Math.sin(x / 47 - time * 3)), r * 1.28, "#fff0c1a8");
		if (r > 5) circle(c, x, y - 1.4 * r, r * 0.34, "#fffdf3e6");
	}
}
