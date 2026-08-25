/**
 * Procedural artwork for Whack-A-Broligarch.
 *
 * This file draws the coin hoard, the HUD backdrops and the action icons. The
 * figure tiles are not drawn here: they composite a supplied portrait bitmap over
 * the hoard rendered below -- see scripts/tiles.mjs. Output is deterministic: the
 * coin scatter uses a seeded PRNG, therefore repeated builds produce
 * byte-identical SVGs.
 *
 * Key canvas is 72 x 72, matching the Stream Deck key resolution.
 */

// Only the hoard and the void behind it are drawn here, so the palette is only
// gold and shadow. The figures are photographs-in-pixels and bring their own.
const PALETTE = {
	voidTop: "#191308",
	voidBottom: "#050403",
	goldLight: "#FFE9A0",
	goldMid: "#F2C33C",
	goldDark: "#B07C0C",
	goldEdge: "#7C5406",
	goldDeep: "#4A3204",
};

/* -------------------------------------------------------------------------- */
/* helpers                                                                     */
/* -------------------------------------------------------------------------- */

/** Deterministic PRNG so the coin scatter never changes between builds. */
function mulberry32(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const round = (n) => Math.round(n * 100) / 100;

/**
 * Builds one coin. Coins are drawn as a rim (thickness), a face, an inner ring
 * and a specular highlight -- enough detail to read as gold at 72 px.
 */
function coin(x, y, scale, tilt) {
	const t = `translate(${round(x)} ${round(y)}) rotate(${round(tilt)}) scale(${round(scale)})`;
	return (
		`<g transform="${t}">` +
		`<ellipse cy="1.7" rx="7" ry="4.9" fill="${PALETTE.goldEdge}"/>` +
		`<ellipse rx="7" ry="4.9" fill="url(#coinFace)"/>` +
		`<ellipse rx="4.5" ry="3" fill="none" stroke="${PALETTE.goldDark}" stroke-width=".65"/>` +
		`<ellipse cx="-2.1" cy="-1.5" rx="2.5" ry="1.3" fill="${PALETTE.goldLight}" opacity=".5"/>` +
		`</g>`
	);
}

/**
 * Skyline of the hoard: two flanking peaks with a dip in the middle. The dip is
 * what the figure surfaces from, and it keeps the face clear of the coins.
 */
const RIDGE = [
	{ x: -6, y: 63 },
	{ x: 8, y: 53 },
	{ x: 20, y: 48 },
	{ x: 28, y: 52 },
	{ x: 36, y: 55 },
	{ x: 44, y: 52 },
	{ x: 52, y: 48 },
	{ x: 64, y: 53 },
	{ x: 78, y: 63 },
];

/** Height of the hoard at a given x, linearly interpolated along the ridge. */
function ridgeAt(x) {
	if (x <= RIDGE[0].x) return RIDGE[0].y;
	for (let i = 1; i < RIDGE.length; i++) {
		const a = RIDGE[i - 1];
		const b = RIDGE[i];
		if (x <= b.x) return a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
	}
	return RIDGE[RIDGE.length - 1].y;
}

/** Scatters coins along the ridge, offset into the hoard by `depth`. */
function coinField(seed, count, opts) {
	const rnd = mulberry32(seed);
	const out = [];
	for (let i = 0; i < count; i++) {
		const x = -4 + rnd() * 80;
		const y = (opts.flat ?? ridgeAt(x)) + opts.depth0 + rnd() * (opts.depth1 - opts.depth0);
		const scale = opts.minScale + rnd() * (opts.maxScale - opts.minScale);
		const tilt = -28 + rnd() * 56;
		out.push({ x, y, scale, tilt });
	}
	// Painter's algorithm: coins lower on the key are nearer the viewer.
	out.sort((a, b) => a.y - b.y);
	return out.map((c) => coin(c.x, c.y, c.scale, c.tilt)).join("");
}

/* -------------------------------------------------------------------------- */
/* shared layers                                                               */
/* -------------------------------------------------------------------------- */

function defs() {
	return (
		`<defs>` +
		`<radialGradient id="vault" cx="50%" cy="34%" r="78%">` +
		`<stop offset="0" stop-color="${PALETTE.voidTop}"/>` +
		`<stop offset="1" stop-color="${PALETTE.voidBottom}"/>` +
		`</radialGradient>` +
		`<linearGradient id="coinFace" x1="0" y1="-5" x2="0" y2="5" gradientUnits="userSpaceOnUse">` +
		`<stop offset="0" stop-color="${PALETTE.goldLight}"/>` +
		`<stop offset=".55" stop-color="${PALETTE.goldMid}"/>` +
		`<stop offset="1" stop-color="${PALETTE.goldDark}"/>` +
		`</linearGradient>` +
		`<linearGradient id="pileBody" x1="0" y1="40" x2="0" y2="72" gradientUnits="userSpaceOnUse">` +
		`<stop offset="0" stop-color="${PALETTE.goldDark}"/>` +
		`<stop offset="1" stop-color="${PALETTE.goldDeep}"/>` +
		`</linearGradient>` +
		`<radialGradient id="pit" cx="50%" cy="45%" r="60%">` +
		`<stop offset="0" stop-color="#0B0903"/>` +
		`<stop offset="1" stop-color="${PALETTE.goldDeep}"/>` +
		`</radialGradient>` +
		`<linearGradient id="glow" x1="0" y1="0" x2="0" y2="34" gradientUnits="userSpaceOnUse">` +
		`<stop offset="0" stop-color="${PALETTE.goldMid}" stop-opacity=".22"/>` +
		`<stop offset="1" stop-color="${PALETTE.goldMid}" stop-opacity="0"/>` +
		`</linearGradient>` +
		`</defs>`
	);
}

const background = () =>
	`<rect width="72" height="72" fill="url(#vault)"/>` + `<rect width="72" height="34" fill="url(#glow)"/>`;

/** Silhouette of the hoard, drawn behind everything so no gaps show through. */
const pileBody = () =>
	`<path d="M-6 72V63L8 53 20 48 28 52 36 55 44 52 52 48 64 53 78 63V72Z" fill="url(#pileBody)"/>`;

/** Coins behind the figure. */
const pileBack = () => coinField(0x5eed01, 15, { depth0: -2, depth1: 6, minScale: 0.6, maxScale: 0.9 });

/** Coins in front of the figure -- this overlap sells the "rising out of it" effect. */
const pileFront = () => coinField(0x5eed02, 18, { depth0: 8, depth1: 22, minScale: 0.8, maxScale: 1.15 });

/** Dark hollow in the hoard where the figure surfaces from. */
const pit = () =>
	`<ellipse cx="36" cy="57.5" rx="12" ry="5.2" fill="url(#pit)"/>` +
	`<ellipse cx="36" cy="56.3" rx="12" ry="5.2" fill="none" stroke="${PALETTE.goldMid}" stroke-width=".8" opacity=".5"/>`;

/* -------------------------------------------------------------------------- */
/* key assets                                                                  */
/* -------------------------------------------------------------------------- */

const wrap = (body, size = 72) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" width="${size}" height="${size}">` +
	defs() +
	body +
	`</svg>`;

/** Empty hoard -- the resting state of a game tile. */
export const tileIdle = () => wrap(background() + pileBody() + pileBack() + pit() + pileFront());

/**
 * The hoard either side of a figure, for tiles whose figure is a bitmap and so
 * cannot be drawn inside one SVG. Composited as backdrop, figure, foreground,
 * the front coins overlap the figure and sell the "rising out of it" effect
 * exactly as they do in the all-vector tiles.
 */
export const tileBackdrop = () => wrap(background() + pileBody() + pileBack() + pit());
export const tileForeground = () => wrap(pileFront());

/** The same backdrop with the plugin icon's rounded corners. */
export const iconBackdrop = () =>
	wrap(
		`<rect width="72" height="72" rx="14" fill="url(#vault)"/>` +
			`<rect width="72" height="34" rx="14" fill="url(#glow)"/>` +
			pileBody() +
			pileBack() +
			pit(),
	);

// The HUD keys carry a plugin-set title, so their artwork stays a low strip of
// coins along the bottom edge and leaves the middle of the key readable.
const hudStrip = () =>
	`<path d="M-2 72V63C10 58 20 55 36 55s26 3 38 8v9Z" fill="url(#pileBody)"/>` +
	coinField(0x5eed03, 10, { flat: 58, depth0: 2, depth1: 13, minScale: 0.7, maxScale: 1 });

/** Backdrop for the HUD keys (start / timer / score) while idle. */
export const keyIdle = () => wrap(background() + hudStrip());

/** Backdrop for the HUD keys while a round is running. */
export const keyActive = () =>
	wrap(
		`<rect width="72" height="72" fill="#2A1004"/>` +
			`<rect width="72" height="72" fill="url(#vault)" opacity=".5"/>` +
			`<rect width="72" height="34" fill="url(#glow)"/>` +
			hudStrip() +
			`<rect x="1.5" y="1.5" width="69" height="69" rx="7" fill="none" stroke="${PALETTE.goldMid}" stroke-width="2.5" opacity=".9"/>`,
	);

/* -------------------------------------------------------------------------- */
/* monochrome icons (Stream Deck requires white-on-transparent)                 */
/* -------------------------------------------------------------------------- */

const mono = (body, size) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="${size}" height="${size}" fill="none">${body}</svg>`;

/** Coin stack -- used for the category and the tile action. */
const coinStackPath =
	`<ellipse cx="10" cy="5.6" rx="6.4" ry="2.6" fill="#FFFFFF"/>` +
	`<path d="M3.6 5.6v2.6c0 1.44 2.87 2.6 6.4 2.6s6.4-1.16 6.4-2.6V5.6c0 1.44-2.87 2.6-6.4 2.6S3.6 7.04 3.6 5.6Z" fill="#FFFFFF" opacity=".75"/>` +
	`<path d="M3.6 10v2.6c0 1.44 2.87 2.6 6.4 2.6s6.4-1.16 6.4-2.6V10c0 1.44-2.87 2.6-6.4 2.6S3.6 11.44 3.6 10Z" fill="#FFFFFF" opacity=".55"/>` +
	`<path d="M3.6 14.4V17c0 1.44 2.87 2.6 6.4 2.6s6.4-1.16 6.4-2.6v-2.6c0 1.44-2.87 2.6-6.4 2.6s-6.4-1.16-6.4-2.6Z" fill="#FFFFFF" opacity=".4"/>`;

export const iconCategory = () => mono(coinStackPath, 28);
export const iconTile = () => mono(coinStackPath, 20);

/** Mallet -- the start action. */
export const iconStart = () =>
	mono(
		`<rect x="2.4" y="3.2" width="15.2" height="5.6" rx="1.6" fill="#FFFFFF"/>` +
			`<rect x="8.6" y="8.8" width="2.8" height="8.4" rx="1.2" fill="#FFFFFF"/>` +
			`<rect x="6.6" y="16.4" width="6.8" height="2.4" rx="1.2" fill="#FFFFFF" opacity=".7"/>`,
		20,
	);

/** Stopwatch -- the difficulty / timer action. */
export const iconTimer = () =>
	mono(
		`<circle cx="10" cy="11.4" r="7.2" fill="none" stroke="#FFFFFF" stroke-width="1.8"/>` +
			`<path d="M10 7.6v4.2l2.8 1.8" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
			`<rect x="7.6" y="1" width="4.8" height="2.2" rx="1.1" fill="#FFFFFF"/>` +
			`<rect x="9" y="2.8" width="2" height="2" fill="#FFFFFF"/>`,
		20,
	);

/** Trophy -- the score action. */
export const iconScore = () =>
	mono(
		`<path d="M6 2h8v4.6a4 4 0 0 1-8 0Z" fill="#FFFFFF"/>` +
			`<path d="M6 3.2H3.6v1.4a3.2 3.2 0 0 0 2.8 3.2ZM14 3.2h2.4v1.4a3.2 3.2 0 0 1-2.8 3.2Z" fill="#FFFFFF" opacity=".75"/>` +
			`<rect x="8.8" y="10.4" width="2.4" height="3.6" fill="#FFFFFF"/>` +
			`<rect x="5.4" y="14" width="9.2" height="2.4" rx="1" fill="#FFFFFF"/>` +
			`<rect x="4" y="16.6" width="12" height="2.4" rx="1" fill="#FFFFFF"/>`,
		20,
	);

/** Play-in-coin -- the launcher action. */
export const iconLauncher = () =>
	mono(
		`<circle cx="10" cy="10" r="8" fill="none" stroke="#FFFFFF" stroke-width="1.8"/>` +
			`<path d="M8.2 6.4 14 10l-5.8 3.6Z" fill="#FFFFFF"/>`,
		20,
	);
