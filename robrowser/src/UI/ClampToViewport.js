/**
 * UI/clampToViewport.js
 *
 * Shared viewport clamp + magnet math for UI components.
 * Used by both UIManager.fixResizeOverflow() (batch, on resize)
 * and GUIComponent._fixPositionOverflow() (single, on append).
 *
 * Pure: takes a resolved element + dimensions + magnet, mutates style only.
 */
import { drawnElement } from 'UI/FitToScreen.js';

/**
 * Keep an element inside the viewport and apply magnet constraints.
 *
 * @param {HTMLElement} el      - The element to reposition (host / ui[0]).
 * @param {number} WIDTH        - Viewport width.
 * @param {number} HEIGHT       - Viewport height.
 * @param {{TOP?:boolean,BOTTOM?:boolean,LEFT?:boolean,RIGHT?:boolean}} [magnet]
 * @param {{left:number,right:number}} [inset] - camera cutout to keep clear of, when the window fits beside it
 */
export default function UIClamp(el, WIDTH, HEIGHT, magnet, inset) {
	if (!el) return;
	const rect = drawnElement(el, HEIGHT).getBoundingClientRect();
	const x = rect.left;
	const y = rect.top;
	const width = rect.width;
	const height = rect.height;
	// Overflow bottom
	if (y + height > HEIGHT) {
		el.style.top = HEIGHT - Math.min(height, HEIGHT) + 'px';
	}
	// Overflow top
	if (y < 0) {
		el.style.top = '0px';
	}
	// A hidden window has no size, and its position means nothing
	const beside = inset && width > 0 && width <= WIDTH - inset.left - inset.right;
	const LEFT = beside ? inset.left : 0;
	const RIGHT = beside ? WIDTH - inset.right : WIDTH;
	// Overflow right
	if (x + width > RIGHT) {
		el.style.left = RIGHT - Math.min(width, RIGHT) + 'px';
	}
	// Overflow left
	if (x < LEFT) {
		el.style.left = LEFT + 'px';
	}
	// Magnet constraints (TOP/LEFT already at 0, no adjustment needed)
	if (magnet) {
		if (magnet.BOTTOM) {
			el.style.top = HEIGHT - height + 'px';
		}
		if (magnet.RIGHT) {
			el.style.left = RIGHT - width + 'px';
		}
	}
}
