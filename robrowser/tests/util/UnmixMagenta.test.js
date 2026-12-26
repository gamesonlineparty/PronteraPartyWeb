import { describe, expect, it } from 'vitest';
import Texture from 'Utils/Texture.js';

describe('Texture.unmixMagenta', () => {
	it('gives back the grey of a smoothed edge, partly transparent', () => {
		// grey 40 at 53% over magenta, as in the translated login buttons
		const data = new Uint8ClampedArray([140, 21, 140, 255]);
		Texture.unmixMagenta(data);
		expect(data[0]).toBe(data[1]);
		expect(data[2]).toBe(data[1]);
		expect(data[0]).toBeGreaterThan(36);
		expect(data[0]).toBeLessThan(43);
		expect(data[3]).toBeGreaterThan(130);
		expect(data[3]).toBeLessThan(140);
	});

	it('leaves greys and cleared pixels alone', () => {
		const pixels = [105, 105, 105, 255, 0, 0, 0, 0, 245, 245, 245, 255];
		const data = new Uint8ClampedArray(pixels);
		Texture.unmixMagenta(data);
		expect([...data]).toEqual(pixels);
	});
});
