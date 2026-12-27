import { beforeEach, describe, expect, it, vi } from 'vitest';

const requests = [];
vi.mock('Core/Client.js', () => ({
	default: { loadFile: (path, onload) => requests.push({ file: path.split('/').pop(), onload }) }
}));
vi.mock('DB/DBManager.js', () => ({ default: { INTERFACE_PATH: 'data/texture/ui/' } }));
vi.mock('Core/Configs.js', () => ({ default: { get: () => 1 } }));
vi.mock('Network/PacketVerManager.js', () => ({ default: { value: 20220406 } }));
vi.mock('Utils/HtmlHelper.js', () => ({
	animateElement: (_el, _props, _duration, done) => {
		queueMicrotask(() => done?.());
		return { stop() {} };
	}
}));

HTMLCanvasElement.prototype.getContext = () => ({
	clearRect() {},
	fillRect() {},
	fillText() {},
	measureText: () => ({ width: 0 })
});
const { default: Background } = await import('UI/Background.js');

const names = Array.from({ length: 12 }, (_, i) => `loading${String(i).padStart(2, '0')}.jpg`);

describe('loading screens', () => {
	beforeEach(() => {
		requests.length = 0;
		Background._startup = null;
		Background.init();
	});

	it('uses the twelve of the client, from loading00 to loading11', () => {
		const used = new Set();
		const random = vi.spyOn(Math, 'random');
		for (let i = 0; i < 12; ++i) {
			random.mockReturnValue((i + 0.5) / 12);
			Background.setLoading();
			used.add(requests.at(-1).file);
		}
		random.mockRestore();
		expect([...used].sort()).toEqual(names);
	});

	it('starts the game on one of them, the same until the login', () => {
		Background.setStartup();
		Background.init();
		Background.setStartup();
		expect(names).toContain(requests[0].file);
		expect(requests[1].file).toBe(requests[0].file);
		Background.setLoginBackground();
		expect(Background._startup).toBeNull();
	});

	it('does not show an image that arrives after another was asked for', async () => {
		Background.setLoading();
		Background.setLoading();
		await new Promise(done => setTimeout(done, 20));
		requests[0].onload('blob:old');
		requests[1].onload('blob:new');
		expect(document.body.innerHTML).not.toContain('blob:old');
		expect(document.body.innerHTML).toContain('blob:new');
	});
});
