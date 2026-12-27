import { describe, expect, it } from 'vitest';
import { localChatTabName, pickByLanguage, translateLeftover } from 'Utils/PageLanguage.js';

describe('texts in the language of the page', () => {
	it('picks by the first two letters, else the fallback', () => {
		const texts = { pt: 'oi', es: 'hola' };
		expect(pickByLanguage(texts, 'hi', 'pt-BR')).toBe('oi');
		expect(pickByLanguage(texts, 'hi', 'ES')).toBe('hola');
		expect(pickByLanguage(texts, 'hi', 'en')).toBe('hi');
		expect(pickByLanguage(texts, 'hi', '')).toBe('hi');
	});

	it('only changes the messages left in English', () => {
		expect(translateLeftover('Auto feeding inactivated.', 'pt')).toMatch(/DESLIGADA$/);
		expect(translateLeftover('Automático feeding activated.', 'es')).toMatch(/ACTIVADA$/);
		expect(translateLeftover('Auto feeding activated.', 'en')).toBe('Auto feeding activated.');
		expect(translateLeftover('Você obteve %s.', 'pt')).toBe('Você obteve %s.');
	});

	it('puts the default chat tabs in the language, and keeps the names of players', () => {
		expect(localChatTabName('Public', 'pt-BR')).toBe('Público');
		expect(localChatTabName('Batalha', 'es')).toBe('Batalla');
		expect(localChatTabName('Batalla', 'en')).toBe('Battle');
		expect(localChatTabName('New Tab', 'pt')).toBe('Nova aba');
		expect(localChatTabName('Drops', 'pt')).toBe('Drops');
		expect(localChatTabName('', 'pt')).toBe('');
	});
});
