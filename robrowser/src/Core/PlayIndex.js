/**
 * Core/PlayIndex.js
 *
 * Added for Prontera Party (2026-12-25): resolves game paths to immutable, content-addressed objects.
 * remoteClient looks like "https://host/play/@<base index>.<world index>.<world>-<language>.<loose files version>/".
 * - Contents of the GRFs: play/objects/, through indexes written by PronteraPartyClient/tools/play/publish_play.py
 *   (format "PPX1") and listed in play-manifest.json.
 * - Loose files (BGM, System, AI, SystemEN): files/, with the hashes in launcher-manifest.json, as the launcher does.
 * Every URL ends in ?v=<first 10 digits of the SHA-256>, the launcher's format, so one cache rule serves everything.
 *
 * This file is part of ROBrowser, (http://www.robrowser.com/).
 */

const REMOTE = /^(.*\/)play\/@([0-9a-f]{16})\.([0-9a-f]{16})\.(legacy|renewal)-([a-z]{2})\.[0-9a-f]{16}\/$/;

/** Hangul -> CP949 bytes (as latin1 string), built from the browser's own decoder. */
let _hangul = null;
function hangulTable() {
	if (!_hangul) {
		_hangul = new Map();
		const decoder = new TextDecoder('euc-kr');
		const pair = new Uint8Array(2);
		for (let a = 0x81; a < 0xff; ++a) {
			for (let b = 0x41; b < 0xff; ++b) {
				pair[0] = a;
				pair[1] = b;
				const s = decoder.decode(pair);
				if (s.length === 1 && s !== '\ufffd' && !_hangul.has(s)) {
					_hangul.set(s, String.fromCharCode(a, b));
				}
			}
		}
	}
	return _hangul;
}

/**
 * Same form as norm() in publish_play.py: CP949 bytes, "/" and ASCII lowercase.
 *
 * @param {string} filename
 * @returns {string}
 */
export function canonicalPath(filename) {
	let path = filename
		.trim()
		.replace(/[\\/]+/g, '/')
		.replace(/^(\.\/|\/)+/, '')
		.replace(/[A-Z]+/g, s => s.toLowerCase());
	if (/[\u0100-\uffff]/.test(path)) {
		const table = hangulTable();
		path = path.replace(/[\u0080-\uffff]/g, c => table.get(c) ?? c);
	}
	return path;
}

function hash1(s) {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; ++i) {
		h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
	}
	return (h ^ (h >>> 15)) >>> 0;
}

function hash2(s) {
	let h = 0x9747b28c;
	for (let i = 0; i < s.length; ++i) {
		h = Math.imul((h << 5) ^ (h >>> 27) ^ s.charCodeAt(i), 0x5bd1e995);
	}
	return (h ^ (h >>> 13)) >>> 0;
}

/**
 * One parsed index. Paths are kept as 64-bit hashes, so ~317k paths cost ~8 MB instead of ~60 MB.
 */
export class IndexFile {
	constructor(buffer) {
		const bytes = (this.bytes = new Uint8Array(buffer));
		const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		if (bytes.length < 12 || view.getUint32(0) !== 0x50505831) {
			throw new Error('Invalid play index');
		}
		this.objects = view.getUint32(4, true);
		this.count = view.getUint32(8, true);
		let size = 16;
		while (size < this.count * 2) {
			size *= 2;
		}
		this.mask = size - 1;
		this.slots = new Uint32Array(size);
		this.check = new Uint32Array(this.count);
		this.refs = new Int32Array(this.count);
		let i = 0;
		this.each((path, ref) => {
			let slot = hash1(path) & this.mask;
			while (this.slots[slot]) {
				slot = (slot + 1) & this.mask;
			}
			this.slots[slot] = i + 1;
			this.check[i] = hash2(path);
			this.refs[i++] = ref;
		});
	}

	/** Calls fn(path, object number or -1 when removed) in order. */
	each(fn) {
		const bytes = this.bytes;
		let pos = 12 + this.objects * 8;
		let created = 0;
		let previous = '';
		const varint = () => {
			let r = 0;
			let shift = 0;
			let b;
			do {
				b = bytes[pos++];
				if (b === undefined) {
					throw new Error('Truncated play index');
				}
				r |= (b & 127) << shift;
				shift += 7;
			} while (b > 127);
			return r;
		};
		for (let i = 0; i < this.count; ++i) {
			const prefix = varint();
			const length = varint();
			let path = previous.slice(0, prefix);
			for (const end = pos + length; pos < end; ++pos) {
				path += String.fromCharCode(bytes[pos]);
			}
			const code = varint();
			let ref = -1;
			if (code === 1) {
				ref = created++;
			} else if (code > 1) {
				ref = created - code + 1;
			}
			fn(path, ref);
			previous = path;
		}
	}

	/** @returns {string|null|undefined} object hash, null when removed, undefined when unknown */
	get(path) {
		const check = hash2(path);
		let slot = hash1(path) & this.mask;
		let entry;
		while ((entry = this.slots[slot])) {
			if (this.check[entry - 1] === check) {
				return this.name(this.refs[entry - 1]);
			}
			slot = (slot + 1) & this.mask;
		}
		return undefined;
	}

	name(ref) {
		if (ref < 0) {
			return null;
		}
		let s = '';
		for (let i = 12 + ref * 8, end = i + 8; i < end; ++i) {
			s += this.bytes[i].toString(16).padStart(2, '0');
		}
		return s;
	}
}

/** Same as BuildFileDownloadUri in the launcher. */
function version(hash) {
	return '?v=' + hash.slice(0, 10);
}

/**
 * Loose files one world and language can see. SystemEN comes from profiles/<world>/, and the language's copy wins,
 * as when the launcher prepares the folder.
 *
 * @param {{files: {path: string, sha256: string}[]}} manifest launcher-manifest.json
 * @param {string} world
 * @param {string} lang
 * @returns {Map<string, {hash: string, file: string}>}
 */
export function looseFiles(manifest, world, lang) {
	const layers = [[], [], []];
	for (const { path, sha256 } of manifest.files) {
		const profile = /^profiles\/([^/]+)\/(?:([^/]+)\/)?(SystemEN\/.+)$/.exec(path);
		const layer = !profile
			? /^(BGM|System|AI)\//.test(path)
				? 0
				: -1
			: profile[1] !== world
				? -1
				: !profile[2]
					? 1
					: profile[2] === lang
						? 2
						: -1;
		if (layer >= 0) {
			layers[layer].push([canonicalPath(profile ? profile[3] : path), { hash: sha256.slice(0, 16), file: path }]);
		}
	}
	return new Map(layers.flat());
}

/** Indexes already on this device. They are named after their content, so they never need to be checked again. */
const INDEX_CACHE = 'play-index';

async function storedIndex(url) {
	try {
		const found = await (await caches.open(INDEX_CACHE)).match(url);
		return found ? await found.arrayBuffer() : null;
	} catch (_e) {
		return null; // no Cache Storage here: the browser's HTTP cache still applies
	}
}

/** Keeps the index and drops the ones of older versions. */
async function storeIndex(url, bytes, current) {
	try {
		const cache = await caches.open(INDEX_CACHE);
		await cache.put(url, new Response(bytes));
		for (const request of await cache.keys()) {
			if (!current.some(id => request.url.includes(`/${id}.bin`))) {
				await cache.delete(request);
			}
		}
	} catch (_e) {
		// Not stored: it is downloaded again next time
	}
}

class PlayIndex {
	static _host = null;
	static _root = '';
	static _layers = null;
	static _loose = null;
	static _ready = null;

	/** Object cache namespace: shared by every world, language and release. */
	static NAMESPACE = 'play-objects';

	static handles(remoteClient) {
		return REMOTE.test(remoteClient);
	}

	/**
	 * Download both indexes (they never change, so the browser cache answers next time) and the launcher manifest.
	 *
	 * @param {string} remoteClient
	 * @returns {Promise<void>}
	 */
	static load(remoteClient) {
		if (PlayIndex._host !== remoteClient) {
			const [, root, base, world, name, lang] = REMOTE.exec(remoteClient);
			PlayIndex._host = remoteClient;
			PlayIndex._root = root;
			PlayIndex._layers = null;
			const get = async (path, options, read, attempt = 0) => {
				try {
					const response = await fetch(root + path, options);
					if (!response.ok) {
						throw new Error('HTTP ' + response.status);
					}
					return await read(response);
				} catch (e) {
					if (attempt >= 3) {
						throw e;
					}
					await new Promise(done => setTimeout(done, 500 << attempt));
					return get(path, options, read, attempt + 1);
				}
			};
			const index = async id => {
				const path = `play/index/${id}.bin${version(id)}`;
				const kept = await storedIndex(root + path);
				const bytes = kept ?? (await get(path, {}, r => r.arrayBuffer()));
				const file = new IndexFile(bytes);
				if (!kept) {
					storeIndex(root + path, bytes, [world, base]);
				}
				return file;
			};
			PlayIndex._ready = Promise.all([
				index(world),
				index(base),
				get('launcher-manifest.json', { cache: 'no-cache' }, async r => looseFiles(await r.json(), name, lang))
			]).then(([top, bottom, loose]) => {
				if (PlayIndex._host === remoteClient) {
					PlayIndex._layers = [top, bottom];
					PlayIndex._loose = loose;
				}
			});
			PlayIndex._ready.catch(() => {
				if (PlayIndex._host === remoteClient) {
					PlayIndex._host = null; // the next request tries again
				}
			});
		}
		return PlayIndex._ready;
	}

	static _find(path) {
		const loose = PlayIndex._loose.get(path);
		if (loose) {
			return loose;
		}
		for (const layer of PlayIndex._layers) {
			const hash = layer.get(path);
			if (hash !== undefined) {
				return hash && { hash };
			}
		}
		return null;
	}

	/**
	 * @param {string} filename
	 * @returns {{key: string, hash: string, url: string, audio: boolean}|null}
	 */
	static resolve(filename) {
		let path = canonicalPath(filename);
		let entry = PlayIndex._find(path);
		if (!entry && path.startsWith('system/')) {
			path = 'systemen/' + path.slice(7);
			entry = PlayIndex._find(path);
		}
		if (!entry) {
			return null;
		}
		const sound = /\.(mp3|wav)$/.exec(path);
		const { hash, file } = entry;
		const key = `${hash.slice(0, 2)}/${hash}${sound ? sound[0] : ''}`;
		const place = file ? `files/${file.split('/').map(encodeURIComponent).join('/')}` : `play/objects/${key}`;
		return { key, hash, url: PlayIndex._root + place + version(hash), audio: !!sound };
	}

	/**
	 * Whether the content is what the index or manifest promised. A file in files/ can be newer than the manifest
	 * for a moment during a publication: it is used, but not kept under the old hash.
	 *
	 * @param {ArrayBuffer} buffer
	 * @param {string} hash
	 * @returns {Promise<boolean>}
	 */
	static async matches(buffer, hash) {
		if (!globalThis.crypto?.subtle) {
			return false;
		}
		const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer), 0, 8);
		return Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') === hash;
	}

	/**
	 * Local answer to the remote client's "filter" request.
	 *
	 * @param {RegExp} regex written for "\" paths, as in GRF tables
	 * @returns {string[]}
	 */
	static search(regex) {
		const found = new Set();
		if (PlayIndex._layers) {
			const [world, base] = PlayIndex._layers;
			const re = new RegExp(regex.source, 'i');
			const test = (path, ref, overridden) => {
				if (ref >= 0 && !overridden) {
					const match = re.exec(path.replace(/\//g, '\\'));
					if (match) {
						found.add(match[0]);
					}
				}
			};
			PlayIndex._loose.forEach((entry, path) => test(path, 0, false));
			world.each((path, ref) => test(path, ref, false));
			base.each((path, ref) => test(path, ref, ref >= 0 && world.get(path) !== undefined));
		}
		return Array.from(found);
	}
}

export default PlayIndex;
