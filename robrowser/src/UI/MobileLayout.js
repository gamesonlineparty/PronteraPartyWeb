/**
 * UI/MobileLayout.js
 *
 * Default places of the HUD on a phone held sideways, where the desktop ones
 * end up under the touch controls. A window the player moved stays where it
 * was left: only the ones still at the desktop default are placed here.
 *
 * This file is part of ROBrowser, (http://www.robrowser.com/).
 */

import Session from 'Engine/SessionStorage.js';

const NO_INSET = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

/** Tallest screen the layout is for: phones and small tablets */
const MAX_HEIGHT = 820;

/** Sizes the windows are drawn with (see each component's CSS) */
const BASIC_INFO = { width: 220, height: 62 };
const SHORTCUT = { width: 280, height: 34 };
const MINIMAP = { width: 128, height: 146, top: 16, right: 16 };
const ROULETTE = { size: 43, top: 74, right: 145 };
const STATUS_ICON = 32;
const LEVEL_UP = 43;
const CHAT_WIDTH = 595;
const TOOL_COLUMNS = 5;
const TOOL_GAP = 3;
const GAP = 4;

/** Where each window opens on a desktop, which is what an untouched preference holds */
const DESKTOP_DEFAULT = {
	BasicInfo: { x: 0, y: 0 },
	ShortCut: { x: 480, y: 0 },
	ChatBox: { x: 0, y: Infinity }
};

const box = (x, y, width, height) => ({ x: Math.round(x), y: Math.round(y), width, height });

/**
 * Compute the place of everything on a screen held sideways.
 *
 * @param {number} width
 * @param {number} height
 * @param {{top:number,right:number,bottom:number,left:number}} [inset] - safe area (camera cutout)
 * @returns {object|null} null when the layout is not for this screen
 */
export function computeMobileLayout(width, height, inset = NO_INSET) {
	if (!(width > height) || height > MAX_HEIGHT) {
		return null;
	}

	const vmin = height / 100;
	const cell = Math.round(Math.max(30, 7.5 * vmin));
	const step = cell + TOOL_GAP;
	const right = width - inset.right;
	const bottom = height - inset.bottom;

	const basicInfo = box(inset.left, inset.top, BASIC_INFO.width, BASIC_INFO.height);
	const tools = box(
		basicInfo.x + basicInfo.width + GAP,
		inset.top + 2,
		step * TOOL_COLUMNS - TOOL_GAP,
		step * 2 - TOOL_GAP
	);
	const miniMap = box(right - MINIMAP.right - MINIMAP.width, inset.top + MINIMAP.top, MINIMAP.width, MINIMAP.height);
	const roulette = box(
		right - ROULETTE.right - ROULETTE.size,
		inset.top + ROULETTE.top,
		ROULETTE.size,
		ROULETTE.size
	);

	// Beside the tools, or under them where the screen is too narrow
	const besideTools = tools.x + tools.width + GAP;
	const shortCut =
		besideTools + SHORTCUT.width + GAP <= miniMap.x
			? box(besideTools, inset.top, SHORTCUT.width, SHORTCUT.height)
			: box(
					Math.max(inset.left, Math.min(tools.x, roulette.x - GAP - SHORTCUT.width)),
					tools.y + tools.height + GAP,
					SHORTCUT.width,
					SHORTCUT.height
				);

	const joystickSize = Math.round(25 * vmin);
	const joystick = box(inset.left + 8, bottom - 7 * vmin - joystickSize, joystickSize, joystickSize);

	// The nine keys sit inside a square, with a column of three more on its right side
	const padSize = 37.5 * vmin;
	const padRight = 6.9 * vmin + 8 + inset.right;
	const padBottom = 10 * vmin + inset.bottom;
	const padX = width - padRight - padSize;
	const padY = height - padBottom - padSize;
	const attack = box(
		padX + 0.24 * padSize - 3.75 * vmin,
		padY + 0.07 * padSize - 3.75 * vmin,
		Math.ceil(padSize * 0.81 + 8.75 * vmin),
		Math.ceil(padSize * 1.16 + 3.75 * vmin)
	);

	// One row growing to the left: under the minimap, or beside it when the keys start there
	const underMap = miniMap.y + miniMap.height + GAP;
	const status =
		underMap + STATUS_ICON + GAP <= attack.y
			? { right: inset.right + 20, top: underMap }
			: { right: inset.right + MINIMAP.right + MINIMAP.width + GAP, top: roulette.y + roulette.height + GAP };

	const chatX = joystick.x + joystick.width + GAP;
	const chatBox = {
		x: chatX,
		y: bottom,
		// 5px: the box is drawn that far from its host's left
		width: Math.max(260, Math.min(CHAT_WIDTH, attack.x - GAP * 2 - 5 - chatX))
	};

	// Up to three level up notices, under the tools or what sits there
	const above = shortCut.y > tools.y ? shortCut : tools;
	const levelUp = box(tools.x, above.y + above.height + GAP, LEVEL_UP * 3, LEVEL_UP);

	return {
		basicInfo,
		tools,
		levelUp,
		cell,
		step,
		miniMap,
		roulette,
		shortCut,
		joystick,
		padRight,
		padBottom,
		attack,
		status,
		chatBox
	};
}

const near = (a, b) => Math.abs(a - b) <= 1;

let _layout = null;
let _probe = null;
const _placed = new Map();
const _followed = new Map();
const _callbacks = [];

/**
 * The safe area, as CSS sees it: script has no other way to read it.
 */
export function readInset() {
	if (!_probe) {
		_probe = document.createElement('div');
		_probe.style.cssText =
			'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
			['top', 'right', 'bottom', 'left'].map(s => `padding-${s}:env(safe-area-inset-${s},0px)`).join(';');
	}
	if (!_probe.isConnected) {
		document.body.appendChild(_probe);
	}
	const style = getComputedStyle(_probe);
	return {
		top: parseFloat(style.paddingTop) || 0,
		right: parseFloat(style.paddingRight) || 0,
		bottom: parseFloat(style.paddingBottom) || 0,
		left: parseFloat(style.paddingLeft) || 0
	};
}

const LAYOUT_KEY = { BasicInfo: 'basicInfo', ShortCut: 'shortCut', ChatBox: 'chatBox' };

class MobileLayout {
	/**
	 * The layout in use, null on a desktop.
	 */
	static get current() {
		return _layout;
	}

	/**
	 * The camera cutout, null without a touch screen.
	 */
	static get inset() {
		return Session.isTouchDevice ? readInset() : null;
	}

	/**
	 * The page runs inside an app's WebView, already full screen.
	 */
	static isInApp(userAgent = navigator.userAgent) {
		return /;\s*wv\)/.test(userAgent);
	}

	/**
	 * Is this where the desktop client opens the window ?
	 * The chat box is given by its bottom, Infinity while it holds on to the end of the screen.
	 */
	static isDesktopDefault(name, position, height) {
		const wanted = DESKTOP_DEFAULT[name];
		return (
			near(position.x, wanted.x) && (name === 'ChatBox' ? position.y >= height - 1 : near(position.y, wanted.y))
		);
	}

	/**
	 * Where a window opens: its place in the layout while the player did not
	 * move it, else the saved one, out of the camera cutout.
	 *
	 * @param {string} name - BasicInfo, ShortCut or ChatBox
	 * @param {{x:number,y:number}} saved
	 * @param {number} width - screen size
	 * @param {number} height
	 * @returns {{x:number,y:number,width?:number}}
	 */
	static place(name, saved, width, height) {
		this.update(width, height);
		_placed.delete(name);
		if (!_layout) {
			return saved;
		}
		if (!this.isDesktopDefault(name, saved, height)) {
			return { x: Math.max(saved.x, _layout.basicInfo.x), y: saved.y };
		}
		const place = _layout[LAYOUT_KEY[name]];
		_placed.set(name, place);
		return place;
	}

	/**
	 * What to save for a window: the desktop default while it is still where
	 * the layout put it, so it is placed again on another screen.
	 *
	 * @param {string} name
	 * @param {{x:number,y:number}} position
	 * @returns {{x:number,y:number}}
	 */
	static toSave(name, position) {
		const place = _placed.get(name);
		if (!place || !near(position.x, place.x) || (name !== 'ChatBox' && !near(position.y, place.y))) {
			return position;
		}
		return { x: DESKTOP_DEFAULT[name].x, y: Math.min(DESKTOP_DEFAULT[name].y, 1e6) };
	}

	/**
	 * Compute the layout for the current screen and input.
	 *
	 * @returns {object|null}
	 */
	static update(width, height) {
		_layout = Session.isTouchDevice ? computeMobileLayout(width, height, readInset()) : null;
		return _layout;
	}

	/**
	 * Follow a window through refresh().
	 *
	 * @param {string} name - BasicInfo, ShortCut or ChatBox
	 * @param {{position:function, move:function}} handle - position() gives null
	 *   while the window is not on screen
	 */
	static follow(name, handle) {
		_followed.set(name, handle);
	}

	/**
	 * Call back with the layout, or null, each time it is computed again.
	 *
	 * @param {function(object|null)} callback
	 */
	static onRefresh(callback) {
		_callbacks.push(callback);
	}

	/**
	 * Keep a level up notice clear of the touch controls: on a desktop they
	 * hold on to the bottom corners.
	 *
	 * @param {HTMLElement} button
	 * @param {number} index - 0 base level, 1 job level, 2 guild
	 */
	static placeLevelUp(button, index) {
		const { left, top, right, bottom } = button.style;
		const place = layout =>
			Object.assign(
				button.style,
				layout
					? {
							left: `${layout.levelUp.x + index * LEVEL_UP}px`,
							top: `${layout.levelUp.y}px`,
							right: 'auto',
							bottom: 'auto'
						}
					: { left, top, right, bottom }
			);
		place(_layout);
		this.onRefresh(place);
	}

	/**
	 * The screen turned or the first touch came: place again the windows the
	 * player did not move.
	 */
	static refresh(width, height) {
		const previous = _layout;
		if (!this.update(width, height) && !previous) {
			return;
		}
		for (const [name, { position, move }] of _followed) {
			const current = position();
			if (!current) {
				continue;
			}
			const place = _placed.get(name);
			const untouched = place
				? near(current.x, place.x) && (name === 'ChatBox' || near(current.y, place.y))
				: this.isDesktopDefault(name, current, height);
			_placed.delete(name);
			if (!untouched) {
				continue;
			}
			if (_layout) {
				_placed.set(name, _layout[LAYOUT_KEY[name]]);
			}
			move(_layout ? _layout[LAYOUT_KEY[name]] : DESKTOP_DEFAULT[name]);
		}
		_callbacks.forEach(callback => callback(_layout));
	}
}

export default MobileLayout;
