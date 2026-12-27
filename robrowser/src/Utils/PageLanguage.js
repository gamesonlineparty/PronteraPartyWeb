/**
 * Utils/PageLanguage.js
 *
 * Texts of our own, in the language of the page (<html lang>), for what the
 * client's tables have no text for.
 *
 * This file is part of ROBrowser, (http://www.robrowser.com/).
 */

/**
 * @param {Object<string, T>} byLanguage - by two letter code
 * @param {T} fallback - for any other language
 * @param {string} [lang]
 * @returns {T}
 * @template T
 */
export function pickByLanguage(byLanguage, fallback, lang = document.documentElement.lang) {
	const code = String(lang || '')
		.slice(0, 2)
		.toLowerCase();
	return Object.prototype.hasOwnProperty.call(byLanguage, code) ? byLanguage[code] : fallback;
}

/** Messages the pt and es tables of the client still have in English, or half way */
const LEFT_IN_ENGLISH = {
	pt: {
		'Auto feeding': 'Alimentação automática',
		'Auto feeding activated.': 'Alimentação automática do mascote LIGADA',
		'Auto feeding inactivated.': 'Alimentação automática do mascote DESLIGADA'
	},
	es: {
		'Automático feeding': 'Alimentación automática',
		'Automático feeding activated.': 'Alimentación automática de la mascota ACTIVADA',
		'Automático feeding inactivated.': 'Alimentación automática de la mascota DESACTIVADA'
	}
};

/**
 * @param {string} message - from the client's table
 * @param {string} [lang]
 * @returns {string} the same one unless it was left in English
 */
export function translateLeftover(message, lang) {
	return pickByLanguage(LEFT_IN_ENGLISH, {}, lang)[message] ?? message;
}

/** Names the chat gives its own tabs: [en, pt, es], as in the client's tables (1291 and 1292) */
const CHAT_TABS = [
	['Public', 'Público', 'Público'],
	['Battle', 'Batalha', 'Batalla'],
	['New Tab', 'Nova aba', 'Nueva pestaña']
];

/**
 * A chat tab keeps the name it was saved with. One the chat named itself
 * follows the language of the page; one the player named stays as it is.
 *
 * @param {string} name
 * @param {string} [lang]
 * @returns {string}
 */
export function localChatTabName(name, lang) {
	const row = CHAT_TABS.find(names => names.includes(name));
	return row ? row[pickByLanguage({ pt: 1, es: 2 }, 0, lang)] : name;
}
