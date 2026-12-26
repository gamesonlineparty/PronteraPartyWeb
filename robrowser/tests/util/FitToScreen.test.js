import { describe, expect, it } from 'vitest';
import FitToScreen, { fitScale } from 'UI/FitToScreen.js';

const box = (width, height) => {
	const el = document.createElement('div');
	Object.defineProperties(el, { offsetWidth: { value: width }, offsetHeight: { value: height } });
	return el;
};

describe('windows on a short screen', () => {
	it('fits the whole window on a phone held sideways', () => {
		const scale = fitScale(540, 460, 924, 427);
		expect(460 * scale).toBeLessThanOrEqual(427);
		expect(scale).toBeGreaterThan(0.9);
	});

	it('leaves part of the height free when asked to', () => {
		expect(365 * fitScale(540, 365, 924, 427, 0.8)).toBeCloseTo(427 * 0.8);
	});

	it('never enlarges, and leaves a desktop alone', () => {
		expect(fitScale(200, 100, 924, 427)).toBe(1);
		expect(fitScale(800, 1200, 1366, 768)).toBe(1);
	});

	it('scales from the top left corner and undoes it once there is room', () => {
		const el = box(540, 460);
		FitToScreen(el, 924, 427);
		expect(el.style.transform).toMatch(/^scale\(0\.9/);
		expect(el.style.transformOrigin).toMatch(/^0(px)? 0/);
		FitToScreen(el, 1366, 768);
		expect(el.style.transform).toBe('');
	});

	it('keeps a transform that is not its own', () => {
		const el = box(100, 100);
		el.style.transform = 'rotate(5deg)';
		FitToScreen(el, 924, 427);
		expect(el.style.transform).toBe('rotate(5deg)');
	});
});
