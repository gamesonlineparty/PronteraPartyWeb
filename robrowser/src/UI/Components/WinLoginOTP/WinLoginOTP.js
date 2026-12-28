/**
 * UI/Components/WinLoginOTP/WinLoginOTP.js
 *
 * Login OTP window (UILoginOTPWnd, WID_LOGINOTPWND)
 * Prompts the player for a 6-digit TOTP code with a 60-second countdown.
 *
 * This file is part of ROBrowser, (http://www.robrowser.com/).
 */

import DB from 'DB/DBManager.js';
import Client from 'Core/Client.js';
import Sound from 'Audio/SoundManager.js';
import KEYS from 'Controls/KeyEventHandler.js';
import UIManager from 'UI/UIManager.js';
import { pickByLanguage } from 'Utils/PageLanguage.js';
import GUIComponent from 'UI/GUIComponent.js';
import 'UI/Elements/Elements.js';
import htmlText from './WinLoginOTP.html?raw';
import cssText from './WinLoginOTP.css?raw';

/**
 * Expected TOTP code length (PACKET.CA.OTP_AUTH sends 6 bytes)
 */
export const OTP_CODE_LENGTH = 6;

/**
 * OTP input time limit in milliseconds (UILoginOTPWnd / CLoginMode: 60 seconds)
 */
export const OTP_TIMEOUT_MS = 60000;

/**
 * Button click sound ("버튼소리.wav" in CP949/latin1)
 */
const BUTTON_SOUND = '\xB9\xF6\xC6\xB0\xBC\xD2\xB8\xAE.wav';

/**
 * Our own texts, the same as in the PC client: the client's tables send the
 * player to an app that this server does not use ("GNJOY MOTP").
 */
const TEXTS = {
	en: {
		title: 'Login code',
		line1: 'Open your authenticator app',
		line2: 'and type the 6 digit code.',
		time: 'Time left',
		code: 'Code',
		ok: 'OK',
		length: 'The code has 6 digits.',
		wrong: 'Wrong or already used code. Wait for the next one.',
		timeout: 'Time is up. Please log in again.'
	},
	pt: {
		title: 'Código de login',
		line1: 'Abra o aplicativo autenticador',
		line2: 'e digite o código de 6 dígitos.',
		time: 'Tempo',
		code: 'Código',
		ok: 'Confirmar',
		length: 'O código tem 6 dígitos.',
		wrong: 'Código errado ou já usado. Espere o próximo.',
		timeout: 'O tempo acabou. Faça login de novo.'
	},
	es: {
		title: 'Código de acceso',
		line1: 'Abre la app de autenticación',
		line2: 'y escribe el código de 6 dígitos.',
		time: 'Tiempo',
		code: 'Código',
		ok: 'Confirmar',
		length: 'El código tiene 6 dígitos.',
		wrong: 'Código incorrecto o ya usado. Espera el siguiente.',
		timeout: 'Se acabó el tiempo. Inicia sesión de nuevo.'
	}
};

/**
 * @param {string} [lang] - language of the page by default
 * @return {typeof TEXTS.en}
 */
export function otpTexts(lang) {
	return pickByLanguage(TEXTS, TEXTS.en, lang);
}

/**
 * Format remaining seconds as "MM : SS" (UILoginOTPWnd::OnProcess)
 *
 * @param {number} remainingSeconds
 * @return {string}
 */
export function formatRemainingTime(remainingSeconds) {
	const clamped = Math.max(0, Math.floor(remainingSeconds));
	const minutes = Math.floor(clamped / 60);
	const seconds = clamped % 60;
	return `${String(minutes).padStart(2, '0')} : ${String(seconds).padStart(2, '0')}`;
}

/**
 * Normalize an OTP code input value
 *
 * @param {string} raw
 * @return {string}
 */
export function normalizeOtpCode(raw) {
	return String(raw ?? '').trim();
}

/**
 * Create WinLoginOTP component
 */
const WinLoginOTP = new GUIComponent('WinLoginOTP', cssText);

WinLoginOTP.render = () => htmlText;

/**
 * Modal login dialog with editable input
 */
WinLoginOTP.mouseMode = GUIComponent.MouseMode.FREEZE;
WinLoginOTP.captureKeyEvents = true;
WinLoginOTP.needFocus = true;

let _titleEl = null;
let _desc1El = null;
let _desc2El = null;
let _timerLabelEl = null;
let _timerValueEl = null;
let _codeLabelEl = null;
let _inputCode = null;
let _btnConfirm = null;
let _btnClose = null;

let _timerId = null;
let _deadline = 0;
let _lastDisplayedSecond = -1;
let _showingAlert = false;
let _confirmSized = false;

/**
 * Initialize component once
 */
WinLoginOTP.init = function init() {
	const root = this.getRoot();
	const container = root.querySelector('#WinLoginOTP');
	const titlebar = root.querySelector('.titlebar');

	this.draggable(titlebar);

	_titleEl = root.querySelector('.titlebar .title');
	_desc1El = root.querySelector('.desc1');
	_desc2El = root.querySelector('.desc2');
	_timerLabelEl = root.querySelector('.timer-label');
	_timerValueEl = root.querySelector('.timer-value');
	_codeLabelEl = root.querySelector('.code-label');
	_inputCode = root.querySelector('input.otp-code');
	_btnConfirm = root.querySelector('.btn.confirm');
	_btnClose = root.querySelector('.titlebar .close');

	if (container) {
		container.addEventListener('contextmenu', event => {
			event.preventDefault();
		});
	}

	if (_inputCode) {
		_inputCode.maxLength = OTP_CODE_LENGTH;
		_inputCode.addEventListener('mousedown', event => {
			_inputCode.focus();
			event.stopImmediatePropagation();
		});
	}

	if (_btnConfirm) {
		_btnConfirm.addEventListener('click', submit);
	}

	if (_btnClose) {
		_btnClose.addEventListener('click', cancel);
	}
};

/**
 * Populate localized labels, reset input, and start 60-second timer on mount
 */
WinLoginOTP.onAppend = function onAppend() {
	_showingAlert = false;

	if (_titleEl) {
		_titleEl.textContent = otpTexts().title;
	}
	if (_desc1El) {
		_desc1El.textContent = otpTexts().line1;
	}
	if (_desc2El) {
		_desc2El.textContent = otpTexts().line2;
	}
	if (_timerLabelEl) {
		_timerLabelEl.textContent = otpTexts().time;
	}
	if (_codeLabelEl) {
		_codeLabelEl.textContent = otpTexts().code;
	}
	if (_btnConfirm) {
		_btnConfirm.textContent = otpTexts().ok;
	}

	syncConfirmButtonSize();
	WinLoginOTP.reset();
	this.placeOnTop();
};

/**
 * Cleanup timer and state when removed
 */
WinLoginOTP.onRemove = function onRemove() {
	stopTimer();
	_showingAlert = false;
	if (_inputCode) {
		_inputCode.value = '';
	}
};

/**
 * Clear input, focus it, and restart the 60-second countdown (UM_REFRESH)
 */
WinLoginOTP.reset = function reset() {
	if (_inputCode) {
		_inputCode.value = '';
		_inputCode.focus();
	}
	startTimer();
};

/**
 * Handle keyboard input (Enter to submit, Escape to cancel)
 *
 * @param {KeyboardEvent} event
 * @return {boolean}
 */
WinLoginOTP.onKeyDown = function onKeyDown(event) {
	if (!this._host || this._host.style.display === 'none' || _showingAlert) {
		return true;
	}

	switch (event.which) {
		case KEYS.ENTER:
			submit();
			event.stopImmediatePropagation();
			return false;
		case KEYS.ESCAPE:
			cancel();
			event.stopImmediatePropagation();
			return false;
	}

	if (this.isEditableFocused()) {
		event.stopImmediatePropagation();
		return true;
	}

	return true;
};

/**
 * Match UIBmpTextButton::SetSize(BitmapWidth(), BitmapHeight()) once bitmap loads
 */
function syncConfirmButtonSize() {
	if (_confirmSized || !_btnConfirm) {
		return;
	}
	_confirmSized = true;
	Client.loadFile(`${DB.INTERFACE_PATH}login_interface/bt_otp_normal.bmp`, dataURI => {
		if (typeof dataURI !== 'string' || !_btnConfirm) {
			return;
		}
		const img = new Image();
		img.onload = () => {
			if (img.naturalWidth > 0 && img.naturalHeight > 0 && _btnConfirm) {
				_btnConfirm.style.width = `${img.naturalWidth}px`;
				_btnConfirm.style.height = `${img.naturalHeight}px`;
			}
		};
		img.src = dataURI;
	});
}

/**
 * Start or restart the 60-second countdown timer
 */
function startTimer() {
	stopTimer();
	_deadline = Date.now() + OTP_TIMEOUT_MS;
	_lastDisplayedSecond = -1;
	tickTimer();
	_timerId = setInterval(tickTimer, 250);
}

/**
 * Stop active countdown timer
 */
function stopTimer() {
	if (_timerId !== null) {
		clearInterval(_timerId);
		_timerId = null;
	}
}

/**
 * Update countdown display and trigger timeout when elapsed
 */
function tickTimer() {
	const remainingMs = Math.max(0, _deadline - Date.now());
	const remainingSeconds = Math.ceil(remainingMs / 1000);

	if (remainingSeconds !== _lastDisplayedSecond) {
		_lastDisplayedSecond = remainingSeconds;
		if (_timerValueEl) {
			_timerValueEl.textContent = formatRemainingTime(remainingSeconds);
		}
	}

	if (remainingMs <= 0) {
		stopTimer();
		WinLoginOTP.onTimeout();
	}
}

/**
 * Focus the OTP input field
 */
function focusInput() {
	if (_inputCode && _inputCode.isConnected) {
		_inputCode.focus();
		_inputCode.select();
	}
}

/**
 * Validate and submit OTP code
 */
function submit() {
	if (_showingAlert) {
		return;
	}

	Sound.play(BUTTON_SOUND);

	const code = normalizeOtpCode(_inputCode ? _inputCode.value : '');
	if (code.length !== OTP_CODE_LENGTH) {
		_showingAlert = true;
		UIManager.showMessageBox(
			otpTexts().length,
			'ok',
			() => {
				_showingAlert = false;
				focusInput();
			},
			true
		);
		return;
	}

	stopTimer();
	WinLoginOTP.onSubmitRequest(code);
}

/**
 * Cancel OTP entry and notify caller
 */
function cancel() {
	if (_showingAlert) {
		return;
	}

	Sound.play(BUTTON_SOUND);
	stopTimer();
	WinLoginOTP.onCancelRequest();
}

/**
 * Callbacks to be assigned by LoginEngine
 */
WinLoginOTP.onSubmitRequest = function onSubmitRequest() {};
WinLoginOTP.onCancelRequest = function onCancelRequest() {};
WinLoginOTP.onTimeout = function onTimeout() {};

/**
 * Register component and export
 */
export default UIManager.addComponent(WinLoginOTP);
