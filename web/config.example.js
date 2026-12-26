// Settings of your server. Copy this file to config.js (git ignores it) and change the values.
// Everything here reaches the player's browser: never put a password or a private address in it.
export default {
	name: 'My Server',
	// Links of the first page; an empty one is hidden
	homeUrl: '',
	registerUrl: 'https://example.com/register',
	// Where players get the source code of the version you run (the GPL-3.0 asks for it)
	sourceUrl: 'https://github.com/you/your-fork',

	// Languages offered, in this order. The texts of the page are in boot.js (TEXT).
	languages: ['en', 'pt', 'es'],

	// Folder or service with the game files (a roBrowserLegacy "remote client"). {world} and {lang} are replaced.
	remoteClient: 'http://127.0.0.1:8000/',
	// WebSocket to TCP proxy in front of your rAthena, such as robrowser/wsproxy.js
	socketProxy: 'ws://127.0.0.1:5999',

	// One entry for each world. The key is the name in the address: play.html?world=classic
	worlds: {
		classic: {
			name: 'Classic',
			description: { en: 'Before Renewal', pt: 'Antes do Renewal', es: 'Antes de Renewal' },
			address: '127.0.0.1',
			port: 6900,
			packetver: 20220406,
			renewal: false
		},
		renewal: {
			name: 'Renewal',
			description: { en: 'Renewal mechanics', pt: 'Mecânicas do Renewal', es: 'Mecánicas de Renewal' },
			address: '127.0.0.1',
			port: 6901,
			packetver: 20220406,
			renewal: true
		}
	},

	// Any other roBrowserLegacy option (see robrowser/applications/pwa/Config.js), for every world
	game: { skipIntro: true, enableCashShop: false, enableBank: false }
};
