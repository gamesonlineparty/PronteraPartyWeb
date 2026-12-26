// node --test web/boot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import config from './config.example.js';
import { TEXT, gameConfig, pickLanguage } from './boot.js';

test('each world gives the game its own address and rules', () => {
	const c = { ...config, remoteClient: 'https://files.example/{world}/{lang}/' };
	const [classic, renewal] = ['classic', 'renewal'].map(w => gameConfig(c, w, 'pt'));
	assert.deepEqual([classic.renewal, classic.servers[0].port, classic.remoteClient], [false, 6900, 'https://files.example/classic/pt/']);
	assert.deepEqual([renewal.renewal, renewal.servers[0].port], [true, 6901]);
	assert.equal(classic.packetDump, false); // the login packet carries the password
});

test('language: address, then saved, then browser, then the first one offered', () => {
	const offered = ['en', 'pt'];
	assert.equal(pickLanguage(offered, '?lang=pt', 'en', ['en']), 'pt');
	assert.equal(pickLanguage(offered, '?lang=xx', 'pt', ['en']), 'pt');
	assert.equal(pickLanguage(offered, '', null, ['fr-FR', 'pt-BR']), 'pt');
	assert.equal(pickLanguage(offered, '', 'es', ['es']), 'en');
});

test('every language has every text', () => {
	for (const t of Object.values(TEXT)) assert.deepEqual(Object.keys(t), Object.keys(TEXT.en));
});
