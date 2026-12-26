/**
 * DB/Jobs/JobTitle.js
 *
 * Class names for the windows. MonsterTable also names sprite files, so its
 * own rows stay in English.
 *
 * This file is part of ROBrowser, (http://www.robrowser.com/).
 */

import JobTitleTable from 'DB/Jobs/JobTitleTable.js';
import MonsterTable from 'DB/Monsters/MonsterTable.js';
import { pickByLanguage } from 'Utils/PageLanguage.js';

const COLUMN = { pt: 0, es: 1 };

/**
 * @param {number} job
 * @param {string} [lang] - the one of the page by default
 * @returns {string|undefined} in English if there is no translation
 */
export function getJobTitle(job, lang) {
	return JobTitleTable[job]?.[pickByLanguage(COLUMN, -1, lang)] ?? MonsterTable[job];
}
