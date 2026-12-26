// node web/build.mjs [output]: joins the page, your config.js and the built game into a folder any web server can serve.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', 'robrowser', 'dist', 'Web');
const out = path.resolve(process.argv[2] ?? path.join(here, '..', 'www'));
const config = path.join(here, 'config.js');
if (!fs.existsSync(config)) throw new Error('web/config.js is missing: copy web/config.example.js and change the values');

fs.mkdirSync(path.join(out, 'app'), { recursive: true });
for (const f of ['Online.js', 'ThreadEventHandler.js', 'PathFindingWorker.js']) {
	// The client's own build ends well even when it fails: check here
	if (fs.statSync(path.join(dist, f)).size < 1000) throw new Error(`${f} is empty`);
	fs.copyFileSync(path.join(dist, f), path.join(out, 'app', f));
}
for (const f of ['index.html', 'play.html', 'boot.js', 'style.css', 'config.js']) fs.copyFileSync(path.join(here, f), path.join(out, f));
console.log(`Ready: ${out}`);
