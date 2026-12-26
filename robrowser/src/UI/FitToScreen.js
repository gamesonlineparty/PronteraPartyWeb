/**
 * UI/FitToScreen.js
 *
 * Draws a window smaller on a screen too short for it, a phone held sideways.
 *
 * This file is part of ROBrowser, (http://www.robrowser.com/).
 */

/** Screens this tall or taller keep every window at its size */
export const COMPACT_HEIGHT = 500;

const MIN_SCALE = 0.5;

/**
 * @param {number} width - of the window
 * @param {number} height
 * @param {number} screenWidth
 * @param {number} screenHeight
 * @param {number} [share] - part of the screen's height the window may take
 * @returns {number} 1 when it is left alone
 */
export function fitScale(width, height, screenWidth, screenHeight, share = 1) {
	if (screenHeight >= COMPACT_HEIGHT || !width || !height) {
		return 1;
	}
	return Math.max(MIN_SCALE, Math.min(1, screenWidth / width, (screenHeight * share) / height));
}

/**
 * What there is to see of a window: some hosts have no size of their own, only
 * their content does. On a desktop these keep being placed by their corner.
 *
 * @param {HTMLElement} el
 * @param {number} screenHeight
 * @returns {HTMLElement}
 */
export function drawnElement(el, screenHeight) {
	if (el.offsetHeight || screenHeight >= COMPACT_HEIGHT) {
		return el;
	}
	return el.shadowRoot?.querySelector('div[id]') ?? el;
}

/**
 * Scale an element from its top left corner, so its left and top stay true.
 *
 * @param {HTMLElement} el
 * @param {number} screenWidth
 * @param {number} screenHeight
 * @param {number} [share]
 */
export default function FitToScreen(el, screenWidth, screenHeight, share) {
	// The size before any scale: a hidden element has none
	const { offsetWidth, offsetHeight } = drawnElement(el, screenHeight);
	const scale = fitScale(offsetWidth, offsetHeight, screenWidth, screenHeight, share);

	if (scale < 1) {
		el.style.transformOrigin = '0 0';
		el.style.transform = `scale(${scale})`;
		el.dataset.fit = '';
	} else if ('fit' in el.dataset && offsetWidth) {
		el.style.transformOrigin = '';
		el.style.transform = '';
		delete el.dataset.fit;
	}
}
