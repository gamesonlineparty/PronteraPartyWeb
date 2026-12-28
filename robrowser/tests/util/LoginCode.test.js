import { describe, expect, it } from 'vitest';
import PACKET from 'Network/PacketStructure.js';
import { formatRemainingTime, normalizeOtpCode, otpTexts } from 'UI/Components/WinLoginOTP/WinLoginOTP.js';

describe('login code from the authenticator app', () => {
	it('sends 0x0ad0 with the code in 9 bytes', () => {
		const pkt = new PACKET.CA.MOTP();
		pkt.otp = '012345';
		const bytes = Array.from(new Uint8Array(pkt.build().buffer));
		expect(bytes).toEqual([0xd0, 0x0a, 0x30, 0x31, 0x32, 0x33, 0x34, 0x35, 0, 0, 0]);
	});

	it('has every text in the three languages', () => {
		const keys = Object.keys(otpTexts('en'));
		for (const lang of ['pt-BR', 'es']) {
			expect(Object.keys(otpTexts(lang))).toEqual(keys);
			expect(otpTexts(lang).title).not.toBe(otpTexts('en').title);
		}
		expect(otpTexts('fr')).toBe(otpTexts('en'));
	});

	it('cleans the code and shows the time', () => {
		expect(normalizeOtpCode(' 123456 ')).toBe('123456');
		expect(formatRemainingTime(59.9)).toBe('00 : 59');
	});
});
