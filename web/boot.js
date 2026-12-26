// First page and start of the game. The world and the language are chosen BEFORE the game loads,
// because roBrowserLegacy fixes the Renewal rules and reads its tables as soon as it is imported.
export const TEXT = {
	en: { pick: 'Choose your world', play: 'Play', register: 'Create account', back: 'Change world', source: 'source code', loading: 'Loading', failed: 'The game could not be loaded. Check your connection and reload the page.', old: 'This browser cannot run the game. Update it, or use Chrome, Edge or Firefox.' },
	pt: { pick: 'Escolha o mundo', play: 'Jogar', register: 'Criar conta', back: 'Trocar de mundo', source: 'código-fonte', loading: 'Carregando', failed: 'Não consegui carregar o jogo. Confira a sua internet e recarregue a página.', old: 'Este navegador não consegue abrir o jogo. Atualize-o ou use o Chrome, Edge ou Firefox.' },
	es: { pick: 'Elige el mundo', play: 'Jugar', register: 'Crear cuenta', back: 'Cambiar de mundo', source: 'código fuente', loading: 'Cargando', failed: 'No se pudo cargar el juego. Revisa tu conexión y recarga la página.', old: 'Este navegador no puede abrir el juego. Actualízalo o usa Chrome, Edge o Firefox.' }
};

export function pickLanguage(offered, search, saved, languages) {
	const ok = l => (offered.includes(l) && TEXT[l] ? l : null);
	return ok(new URLSearchParams(search).get('lang')) ?? ok(saved) ?? languages.map(l => ok(l.slice(0, 2).toLowerCase())).find(Boolean) ?? offered[0];
}

/** What roBrowserLegacy reads from window.ROConfig */
export function gameConfig(config, id, lang) {
	const w = config.worlds[id];
	return {
		application: 1, development: false, packetDump: false, skipServerList: true, saveFiles: false, version: '1',
		...config.game,
		remoteClient: config.remoteClient.replaceAll('{world}', id).replaceAll('{lang}', lang),
		registrationweb: config.registerUrl,
		renewal: w.renewal, packetver: w.packetver,
		servers: [{ display: `${config.name} ${w.name}`, desc: w.name, address: w.address, port: w.port, version: w.version ?? 55, langtype: w.langtype ?? 1, packetver: w.packetver, renewal: w.renewal, packetKeys: false, socketProxy: config.socketProxy, adminList: [] }]
	};
}

const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* no storage */ } } };

function link(a, href) { if (href) a.href = href; else a.hidden = true; }

function chooseWorld(config, lang) {
	const langs = document.querySelector('.langs'), worlds = document.getElementById('worlds'), play = document.getElementById('play');
	for (const l of config.languages) {
		const a = Object.assign(document.createElement('a'), { href: `?lang=${l}`, textContent: l.toUpperCase(), lang: l });
		if (l === lang) a.setAttribute('aria-current', 'true');
		langs.append(a);
	}
	const last = store.get('play-world');
	for (const [id, w] of Object.entries(config.worlds)) {
		const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'world', value: id });
		const title = document.createElement('b'), text = document.createElement('span'), label = document.createElement('label');
		title.textContent = w.name;
		text.textContent = w.description?.[lang] ?? '';
		label.append(input, title, text);
		worlds.append(label);
		input.addEventListener('change', () => { play.href = `play.html?world=${encodeURIComponent(id)}`; });
		if (id === last || !worlds.querySelector(':checked')) { input.checked = true; input.dispatchEvent(new Event('change')); }
	}
	document.getElementById('name').textContent = config.name;
	link(document.getElementById('home'), config.homeUrl);
	link(document.getElementById('register'), config.registerUrl);
}

function startGame(config, id, lang, t) {
	const status = document.getElementById('status');
	const fail = m => { status.textContent = m; document.body.classList.add('failed'); };
	store.set('play-world', id);
	document.title = `${config.name} ${config.worlds[id].name}`;
	status.textContent = `${t.loading} ${config.worlds[id].name}…`;
	if (typeof WebAssembly !== 'object' || !document.createElement('canvas').getContext('webgl2')) return fail(t.old);
	window.ROConfig = gameConfig(config, id, lang);
	document.head.append(Object.assign(document.createElement('script'), { type: 'module', src: 'app/Online.js', onerror: () => fail(t.failed) }));
}

async function main() {
	const { default: config } = await import('./config.js');
	const lang = pickLanguage(config.languages, location.search, store.get('play-lang'), navigator.languages ?? []);
	store.set('play-lang', lang);
	document.documentElement.lang = lang;
	for (const e of document.querySelectorAll('[data-t]')) e.textContent = TEXT[lang][e.dataset.t];
	link(document.getElementById('source'), config.sourceUrl);
	if (document.body.classList.contains('choose')) { document.title = config.name; return chooseWorld(config, lang); }
	const id = new URLSearchParams(location.search).get('world');
	if (!Object.hasOwn(config.worlds, id ?? '')) return location.replace('./');
	startGame(config, id, lang, TEXT[lang]);
}
if (typeof document !== 'undefined') main();
