import { beforeEach, describe, expect, it } from 'vitest';
import Session from 'Engine/SessionStorage.js';
import MobileLayout, { computeMobileLayout } from 'UI/MobileLayout.js';

const CUTOUT = 50;
const screens = [
	['Xiaomi 15T, camera on the left', 924, 427, { top: 0, right: 0, bottom: 0, left: CUTOUT }],
	['Xiaomi 15T, camera on the right', 924, 427, { top: 0, right: CUTOUT, bottom: 0, left: 0 }],
	['small phone', 740, 360, { top: 0, right: 0, bottom: 0, left: 0 }],
	['small phone with a cutout', 780, 360, { top: 0, right: 0, bottom: 0, left: 30 }],
	['tablet', 1180, 820, { top: 0, right: 0, bottom: 0, left: 0 }]
];

const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('phone layout', () => {
	it.each(screens)('nothing overlaps nor leaves the screen: %s', (_name, width, height, inset) => {
		const l = computeMobileLayout(width, height, inset);
		// 108: the chat box at its default size
		const chat = { x: l.chatBox.x, y: l.chatBox.y - 108, width: l.chatBox.width + 5, height: 108 };
		const icons = 4;
		const statusWidth = 32 + (icons - 1) * 45;
		const status = { x: width - l.status.right - statusWidth, y: l.status.top, width: statusWidth, height: 32 };
		const places = Object.entries({
			basicInfo: l.basicInfo,
			tools: l.tools,
			levelUp: l.levelUp,
			miniMap: l.miniMap,
			roulette: l.roulette,
			shortCut: l.shortCut,
			joystick: l.joystick,
			attack: l.attack,
			status,
			chat
		});

		for (const [name, a] of places) {
			expect(a.x, name).toBeGreaterThanOrEqual(inset.left);
			expect(a.y, name).toBeGreaterThanOrEqual(inset.top);
			expect(a.x + a.width, name).toBeLessThanOrEqual(width - inset.right);
			expect(a.y + a.height, name).toBeLessThanOrEqual(height - inset.bottom);
			for (const [other, b] of places) {
				if (a !== b) expect(overlap(a, b), `${name} x ${other}`).toBe(false);
			}
		}
	});

	it('is not for a screen held upright nor for a monitor', () => {
		expect(computeMobileLayout(427, 924)).toBe(null);
		expect(computeMobileLayout(1920, 1080)).toBe(null);
	});
});

describe('places the player chose', () => {
	beforeEach(() => {
		Session.isTouchDevice = true;
	});

	it('leaves the desktop as it is', () => {
		Session.isTouchDevice = false;
		const saved = { x: 0, y: 0 };
		expect(MobileLayout.place('BasicInfo', saved, 924, 427)).toBe(saved);
		expect(MobileLayout.toSave('BasicInfo', saved)).toBe(saved);
	});

	it('moves a window still at the desktop default, and saves it as untouched', () => {
		const place = MobileLayout.place('ShortCut', { x: 480, y: 0 }, 924, 427);
		expect(place).toMatchObject(computeMobileLayout(924, 427).shortCut);
		expect(MobileLayout.toSave('ShortCut', { x: place.x, y: place.y })).toEqual({ x: 480, y: 0 });
	});

	it('keeps a window the player moved, before or after', () => {
		expect(MobileLayout.place('ShortCut', { x: 300, y: 90 }, 924, 427)).toEqual({ x: 300, y: 90 });
		MobileLayout.place('ShortCut', { x: 480, y: 0 }, 924, 427);
		expect(MobileLayout.toSave('ShortCut', { x: 300, y: 90 })).toEqual({ x: 300, y: 90 });
	});

	it('follows the screen when it turns, but not a window that was moved', () => {
		const moved = { x: 111, y: 99 };
		const still = { ...MobileLayout.place('BasicInfo', { x: 0, y: 0 }, 924, 427) };
		MobileLayout.place('ShortCut', moved, 924, 427);
		const moves = [];
		MobileLayout.follow('BasicInfo', { position: () => still, move: p => moves.push(['BasicInfo', p.x]) });
		MobileLayout.follow('ShortCut', { position: () => moved, move: p => moves.push(['ShortCut', p.x]) });
		MobileLayout.refresh(780, 360);
		expect(moves).toEqual([['BasicInfo', 0]]);
	});

	it('knows the page runs in the app', () => {
		expect(MobileLayout.isInApp('Mozilla/5.0 (Linux; Android 15; 25069PTEBG; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0 Mobile Safari/537.36')).toBe(true);
		expect(MobileLayout.isInApp('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36')).toBe(false);
	});
});
