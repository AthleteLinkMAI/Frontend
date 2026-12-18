import swimmerUrl from "./swimmer.png";

type Context = CanvasRenderingContext2D;
type Point = [number, number];
const duration = 2640;
const tau = 2 * Math.PI;

// Cache the photographic pieces once. Coordinates and joint pivots are in the 1024×1536 sheet.
function rig(sheet: HTMLImageElement) {
	function piece(outline: string, [x, y]: Point, [endX, endY]: Point, radius: number) {
		const part = document.createElement("canvas");
		part.width = part.height = radius * 2;
		const ctx = part.getContext("2d");
		ctx.translate(radius, radius);
		ctx.rotate(-Math.atan2(endY - y, endX - x));
		ctx.translate(-x, -y);
		ctx.clip(new Path2D(outline));
		ctx.drawImage(sheet, 0, 0);
		const length = Math.hypot(endX - x, endY - y);
		return (c: Context, [ax, ay]: Point, [bx, by]: Point) => {
			c.save();
			c.translate(ax, ay);
			c.rotate(Math.atan2(by - ay, bx - ax));
			c.scale(Math.hypot(bx - ax, by - ay) / length, 1);
			c.drawImage(part, -radius, -radius);
			c.restore();
		};
	}
	return {
		// The face and torso always use the same exposure, including the glasses and hair.
		body: piece(
			"M325 424 Q362 368 556 350 L683 282 H810 V414 L777 409 Q764 451 731 454 L713 469 Q693 500 632 507 Q581 513 550 537 L356 545 Q313 506 325 424",
			[390, 465],
			[625, 425],
			435,
		),
		sleeve: piece(
			"M580 185 Q579 133 624 129 Q645 130 677 165 L760 187 Q802 229 759 252 L614 236 Q570 229 580 185",
			[625, 184],
			[747, 214],
			182,
		),
		cuff: piece(
			"M584 1116 Q608 1092 644 1107 L705 1112 745 1104 751 1154 617 1189 Q553 1171 584 1116",
			[620, 1140],
			[746, 1129],
			158,
		),
		hand: piece(
			"M882 207 L909 206 Q935 194 952 199 L1020 207 V246 L907 238 Q875 238 882 207",
			[882, 222],
			[1012, 218],
			142,
		),
		thigh: piece(
			"M414 1343 Q458 1396 417 1456 L266 1502 Q205 1494 233 1441 L267 1424 L334 1368 Q377 1319 414 1343",
			[389, 1395],
			[263, 1458],
			213,
		),
		shin: piece(
			"M106 1420 L185 1421 242 1429 Q303 1426 301 1463 Q298 1506 239 1506 H105 Z",
			[260, 1460],
			[116, 1450],
			175,
		),
		shoe: piece("M133 1426 L131 1469 12 1517 V1393 H110 Z", [116, 1450], [26, 1490], 131),
	};
}

let loading = false;
let parts: ReturnType<typeof rig>;
export function prepareSwimmer() {
	if (loading || parts) return;
	loading = true;
	const photo = new Image();
	photo.src = swimmerUrl;
	// A missing optional asset must never interrupt routing.
	photo
		.decode()
		.then(() => {
			parts = rig(photo);
		})
		.catch(() => {
			loading = false;
		});
}

// Periodic Catmull-Rom interpolation keeps velocity continuous, including across cycles.
function joint(points: Point[], phase: number): Point {
	const n = points.length,
		t = phase * n;
	const i = Math.floor(t),
		u = t - i;
	const a = points[(i + n - 1) % n],
		b = points[i % n],
		d = points[(i + 1) % n],
		e = points[(i + 2) % n];
	const axis = (k: number) =>
		b[k] +
		0.5 * u * (d[k] - a[k] + u * (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k] + u * (3 * (b[k] - d[k]) + e[k] - a[k])));
	return [axis(0), axis(1)];
}

// Projected joint positions: glide, outsweep, catch, pull, recovery and frog kick.
// The far arm opens away from the viewer, while the two hands meet on extension.
const elbow: Point[] = [
	[134, 70],
	[126, 76],
	[52, 86],
	[-47, 90],
	[-91, 69],
	[-56, 103],
	[32, 104],
	[120, 73],
];
const wrist: Point[] = [
	[266, 84],
	[254, 94],
	[145, 156],
	[3, 171],
	[37, 115],
	[80, 102],
	[164, 84],
	[252, 81],
];
const fingers: Point[] = [
	[123, -6],
	[114, 14],
	[80, 59],
	[67, 52],
	[85, 26],
	[105, -5],
	[123, -19],
	[124, -9],
];
const farElbow: Point[] = [
	[132, 57],
	[133, 45],
	[125, 16],
	[101, 14],
	[89, 51],
	[106, 68],
	[125, 59],
	[133, 58],
];
const farWrist: Point[] = [
	[267, 77],
	[268, 60],
	[254, 72],
	[209, 80],
	[150, 98],
	[153, 90],
	[207, 76],
	[259, 74],
];
const farFingers: Point[] = [
	[119, -4],
	[120, 9],
	[99, 53],
	[14, 86],
	[-40, 47],
	[23, 11],
	[76, -16],
	[122, -5],
];
const knee: Point[] = [
	[-153, 18],
	[-153, 18],
	[-149, 22],
	[-143, 41],
	[-131, 68],
	[-113, 87],
	[-128, 83],
	[-147, 48],
];
const ankle: Point[] = [
	[-299, 14],
	[-299, 14],
	[-293, 9],
	[-277, -10],
	[-230, -37],
	[-163, -49],
	[-213, 1],
	[-282, 42],
];
const foot: Point[] = [
	[-92, 34],
	[-92, 34],
	[-94, 26],
	[-99, 13],
	[-102, -20],
	[-93, -55],
	[-89, -33],
	[-97, 16],
];

function add([x, y]: Point, [dx, dy]: Point): Point {
	return [x + dx, y + dy];
}

function stroke(c: Context, phase: number) {
	const hip: Point = [0, 0];
	const pitch = -0.013 + 0.061 * Math.cos(phase * tau);
	const shoulder: Point = [Math.cos(pitch) * 235 + Math.sin(pitch) * 40, Math.sin(pitch) * 235 - Math.cos(pitch) * 40];
	function arm(far: boolean) {
		const e = add(shoulder, joint(far ? farElbow : elbow, phase));
		const w = add(shoulder, joint(far ? farWrist : wrist, phase));
		const tips = add(w, joint(far ? farFingers : fingers, phase));
		parts.sleeve(c, shoulder, e);
		parts.hand(c, w, tips);
		parts.cuff(c, e, w);
	}
	function leg(far: boolean) {
		const k = joint(knee, phase),
			a = joint(ankle, phase);
		if (far) {
			const spread = 0.5 - 0.5 * Math.cos(tau * (phase - 0.19));
			k[1] -= 18 + 61 * spread;
			a[1] -= 23 + 65 * spread;
			a[0] += 28;
		}
		parts.shoe(c, a, add(a, joint(foot, phase)));
		parts.shin(c, k, a);
		parts.thigh(c, hip, k);
	}
	leg(true);
	arm(true);
	leg(false);
	parts.body(c, hip, shoulder);
	arm(false);
}

// Bubbles released by each kick and pull drift upward independently of the swimmer.
function wake(c: Context, bubble: HTMLCanvasElement, progress: number, distance: number) {
	for (let i = 0; i < 145; i++) {
		const hand = i < 50;
		const age = (progress * 6 + i * 0.618) % 1;
		const born = progress - age / 6;
		if (born < 0 || born > 1) continue;
		const phase = (born * 3) % 1;
		const [x, y] = joint(hand ? wrist : ankle, phase);
		const spread = Math.sin(i * 42.1);
		const dx = distance * travel(born) + x + (hand ? 288 : -40) + 35 * spread;
		const dy = depth(born) + y + (hand ? -29 : 0) + (27 + 63 * age) * Math.cos(i * 8.6) - 117 * age * age;
		const size = 4 + 13 * spread ** 4;
		c.globalAlpha = Math.min(1, age * 10) * (1 - age) * 0.88;
		c.drawImage(bubble, dx, dy, size, size);
	}
}

function travel(progress: number) {
	return progress + 0.013 * Math.sin(tau * 3 * progress);
}

function depth(progress: number) {
	return 19 * Math.sin(tau * (3 * progress + 0.18)) - 40 * Math.sin(Math.PI * progress);
}

export function drawSwimmer(c: Context, bubble: HTMLCanvasElement, elapsed: number, w: number, h: number) {
	if (!parts || elapsed < 0 || elapsed > (duration * 7) / 6) return;
	const progress = elapsed / duration;
	const phase = (progress * 3) % 1;
	const scale = Math.min(1.14, w / 1070, h / 860, Math.max(0.41, w / 1560));
	const distance = w / scale + 1040;
	c.save();
	c.translate(-635 * scale, h / 2);
	c.scale(scale, scale);
	if (progress <= 1) {
		c.save();
		c.translate(distance * travel(progress), depth(progress));
		stroke(c, phase);
		c.restore();
	}
	wake(c, bubble, progress, distance);
	c.restore();
}
