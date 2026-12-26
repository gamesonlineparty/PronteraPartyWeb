/**
 * UI/GUI/Translate.js
 *
 * Puts the texts of WindowTexts.js in the language of the page (<html lang>).
 *
 * This file is part of ROBrowser, (http://www.robrowser.com/).
 */

import { pickByLanguage } from 'Utils/PageLanguage.js';
import { NUMBERED_TEXTS, WINDOW_TEXTS } from './WindowTexts.js';

const COLUMN = { pt: 1, es: 2 };
const ATTRIBUTES = ['title', 'placeholder', 'alt'];
const byColumn = {};

function getTable(lang) {
	const column = pickByLanguage(COLUMN, 0, lang);
	if (!column) return null;
	byColumn[column] ??= {
		texts: new Map(WINDOW_TEXTS.map(row => [row[0], row[column]])),
		numbered: new Map(NUMBERED_TEXTS.map(row => [row[0], row[column]]))
	};
	return byColumn[column];
}

/**
 * @param {string} text - in English
 * @param {string} [lang]
 * @returns {string} the same one if there is no translation
 */
export function translate(text, lang) {
	const table = getTable(lang);
	if (!table || typeof text !== 'string') return text;
	const [, before, body, after] = /^(\s*)([^]*?)(\s*)$/.exec(text);
	const key = body.replace(/\s+/g, ' ');
	const found = table.texts.get(key);
	if (found !== undefined) return before + found + after;
	const numbered = /^(.+) (\d+(?:-\d+)?)$/.exec(key);
	const name = numbered && table.numbered.get(numbered[1]);
	return name ? `${before}${name} ${numbered[2]}${after}` : text;
}

/**
 * Translates the fixed texts of a window. Call it on its own HTML, before
 * names and messages of players are written in it.
 *
 * @param {Element} root
 * @param {string} [lang]
 */
export function translateNode(root, lang) {
	if (!getTable(lang)) return;
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		const node = walker.currentNode;
		if (node.parentNode.nodeName === 'STYLE') continue;
		const text = translate(node.data, lang);
		if (text !== node.data) node.data = text;
	}
	for (const name of ATTRIBUTES) {
		for (const node of root.querySelectorAll(`[${name}]`)) {
			const value = node.getAttribute(name);
			const text = translate(value, lang);
			if (text !== value) node.setAttribute(name, text);
		}
	}
}
