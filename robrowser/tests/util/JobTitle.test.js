import { describe, expect, it } from 'vitest';
import { getJobTitle } from 'DB/Jobs/JobTitle.js';
import JobTitleTable from 'DB/Jobs/JobTitleTable.js';
import MonsterTable from 'DB/Monsters/MonsterTable.js';

describe('getJobTitle', () => {
	it('names a class in the language of the page', () => {
		expect(getJobTitle(0, 'pt-BR')).toBe('Aprendiz');
		expect(getJobTitle(4072, 'pt-BR')).toBe('Renegado');
		expect(getJobTitle(4252, 'es')).toBe('Caballero Dragón');
		expect(getJobTitle(4072, 'en')).toBe('Shadow Chaser');
	});

	it('falls back to English, and keeps the sprite names', () => {
		expect(getJobTitle(4351, 'pt-BR')).toBe('Druid');
		expect(getJobTitle(999999, 'pt-BR')).toBeUndefined();
		expect(MonsterTable[4072]).toBe('Shadow Chaser');
	});

	it('has both languages for every class, and only for classes', () => {
		for (const [job, names] of Object.entries(JobTitleTable)) {
			expect(MonsterTable[job]).toBeTruthy();
			expect(names).toHaveLength(2);
			expect(names.every(Boolean)).toBe(true);
			expect(Number(job) <= 25 || (job >= 4001 && job < 4320)).toBe(true);
		}
	});
});
