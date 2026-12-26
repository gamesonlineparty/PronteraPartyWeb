import { describe, expect, it } from 'vitest';
import { translate, translateNode } from 'UI/GUI/Translate.js';
import { NUMBERED_TEXTS, WINDOW_TEXTS } from 'UI/GUI/WindowTexts.js';

describe('translate', () => {
	it('has every text once, in the three languages', () => {
		const rows = [...WINDOW_TEXTS, ...NUMBERED_TEXTS];
		expect(rows.every(row => row.length === 3 && row.every(Boolean))).toBe(true);
		expect(new Set(rows.map(row => row[0])).size).toBe(rows.length);
		for (const row of rows) {
			const formats = row.map(text => (text.match(/%[sd]/g) ?? []).join());
			expect(new Set(formats).size).toBe(1);
		}
	});

	it('keeps English pages, unknown texts and the spaces around', () => {
		expect(translate('Weight :', 'en')).toBe('Weight :');
		expect(translate('Poring', 'pt-BR')).toBe('Poring');
		expect(translate('\n\tWeight : ', 'pt-BR')).toBe('\n\tPeso : ');
		expect(translate('Skill bar 1-2', 'es')).toBe('Barra 1-2');
	});

	it('translates the texts and tooltips of a window', () => {
		const root = document.createElement('div');
		root.innerHTML = '<p>Base Lv. <b>105</b></p><i title="Scrolls"></i><input placeholder="Item Search">';
		translateNode(root, 'es');
		expect(root.textContent).toBe('Nv. Base 105');
		expect(root.querySelector('i').title).toBe('Pergaminos');
		expect(root.querySelector('input').placeholder).toBe('Buscar objeto');
	});
});
