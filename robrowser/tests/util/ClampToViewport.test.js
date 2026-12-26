import { describe, expect, it } from 'vitest';
import ClampToViewport from 'UI/ClampToViewport.js';

const windowAt = (left, top, width, height) => {
	const el = document.createElement('div');
	el.style.left = `${left}px`;
	el.style.top = `${top}px`;
	el.getBoundingClientRect = () => ({ left, top, width, height });
	return el;
};
const left = (x, width, inset) => {
	const el = windowAt(x, 10, width, 100);
	ClampToViewport(el, 924, 427, null, inset);
	return el.style.left;
};

describe('windows and the camera cutout', () => {
	it('moves a window out of the cutout, on either side', () => {
		expect(left(0, 280, { left: 50, right: 0 })).toBe('50px');
		expect(left(700, 280, { left: 0, right: 50 })).toBe('594px');
	});

	it('leaves the ones already clear of it, and those as wide as the screen', () => {
		expect(left(60, 280, { left: 50, right: 0 })).toBe('60px');
		expect(left(0, 924, { left: 50, right: 0 })).toBe('0px');
	});

	it('does not move a hidden window', () => {
		const el = windowAt(480, 10, 0, 0);
		el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 });
		ClampToViewport(el, 924, 427, null, { left: 50, right: 0 });
		expect(el.style.left).toBe('480px');
	});

	it('changes nothing without a cutout', () => {
		expect(left(0, 280)).toBe('0px');
		expect(left(900, 280)).toBe('644px');
	});
});
