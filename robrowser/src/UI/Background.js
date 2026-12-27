/**
 * UI/Background.js
 *
 * Background Manager
 *
 * This file is part of ROBrowser, (http://www.robrowser.com/).
 *
 * @author Vincent Thibault
 */

/**
 * Load dependencies
 */
import DB from 'DB/DBManager.js';
import Client from 'Core/Client.js';
import Configs from 'Core/Configs.js';
import PACKETVER from 'Network/PacketVerManager.js';
import { animateElement } from 'Utils/HtmlHelper.js';

/**
 * @var {HTMLElement} Background overlay (used for transition)
 */
const _overlay = document.createElement('div');
Object.assign(_overlay.style, {
	position: 'absolute',
	top: '0',
	left: '0',
	zIndex: '1010',
	backgroundColor: 'black',
	opacity: '0'
});

const _container = document.createElement('div');
Object.assign(_container.style, {
	position: 'absolute',
	top: '0',
	left: '0',
	zIndex: '1',
	width: '100%',
	height: '100%',
	overflow: 'hidden',
	containerType: 'size',
	backgroundPosition: 'center',
	backgroundColor: 'black'
});

/**
 * @var {HTMLCanvasElement} Background canvas element
 */
const _canvas = document.createElement('canvas');
Object.assign(_canvas.style, { position: 'absolute', top: '0', left: '0', zIndex: '2' });

/**
 * @var {CanvasRenderingContext2D} Background context
 */
const _ctx = _canvas.getContext('2d');

/** The client's own screen, for the time the tiles take to load */
const SCREEN_RATIO = 4 / 3;

/** Loading screens of the client: loading00.jpg to loading11.jpg, as many as it uses with langtype 1 */
const LOADING_COUNT = 12;

/** They are 16:9 art saved as 640x480, which the client stretches back over the window */
const LOADING_RATIO = 16 / 9;

/**
 * Show a loading screen whole, at its real proportions. What the window has
 * left, on a phone above all, is filled with the same image, blurred.
 *
 * @param {string} url
 */
function showLoadingImage(url) {
	const fill = document.createElement('div');
	Object.assign(fill.style, {
		position: 'absolute',
		inset: '-5%',
		background: `url(${url}) center / cover`,
		filter: 'blur(24px) brightness(0.6)'
	});

	const image = document.createElement('div');
	Object.assign(image.style, {
		position: 'absolute',
		top: '50%',
		left: '50%',
		transform: 'translate(-50%, -50%)',
		width: `min(100cqw, ${100 * LOADING_RATIO}cqh)`,
		height: `min(100cqh, ${100 / LOADING_RATIO}cqw)`,
		background: `url(${url}) center / 100% 100%`
	});

	_container.append(fill, image);
}

/**
 * Size a grid of tiles to cover the container without stretching them.
 *
 * @param {HTMLElement} grid
 * @param {number} ratio - width over height of all the tiles together
 */
function coverWithGrid(grid, ratio) {
	Object.assign(grid.style, {
		position: 'absolute',
		top: '50%',
		left: '50%',
		transform: 'translate(-50%, -50%)',
		width: `max(100cqw, ${100 * ratio}cqh)`,
		height: `max(100cqh, ${100 / ratio}cqw)`
	});
}

/**
 * Render background (or a black background if no image is loaded yet)
 */
function render() {
	_ctx.clearRect(0, 0, _canvas.width, _canvas.height);

	if (Background._progress > -1) {
		Background.setPercent(Background._progress);
	}
}

/**
 * Background Namespace
 */
class Background {
	/**
	 * Background loading progress
	 * @var {number} percent
	 */
	static _progress = -1;

	/**
	 * @var {object|null} current overlay animation handle
	 */
	static _overlayAnim = null;

	/**
	 * @var {Array} loading screen filenames
	 */
	static _loading = [];

	/**
	 * @var {string|null} loading screen kept while the game starts, which sets it more than once
	 */
	static _startup = null;

	/**
	 * @var {number} last image asked for: an older one that arrives late is not shown over it
	 */
	static _imageId = 0;

	/**
	 * @var {object|null} removal in progress, dropped when a background is set during its fade
	 */
	static _removal = null;

	/**
	 * Initialize Background component
	 *
	 * @param {Array} loading - Array of loading filenames stored in clientinfo.xml
	 */
	static init(loading) {
		Background._progress = 0;
		_canvas.style.zIndex = '1';

		render();

		if (loading) {
			Background._loading = loading;
			return;
		}

		// Generate default loadings
		Background._loading = Array.from(
			{ length: LOADING_COUNT },
			(_, i) => `loading${String(i).padStart(2, '0')}.jpg`
		);
	}

	/**
	 * Resize the background
	 */
	static resize(width, height) {
		_canvas.width = width;
		_canvas.height = height;
		Object.assign(_overlay.style, { width: width + 'px', height: height + 'px' });
		Object.assign(_container.style, { width: width + 'px', height: height + 'px' });

		_ctx.clearRect(0, 0, width, height);

		render();
	}

	/**
	 * Set an image as background
	 *
	 * @param {string|Array<string>} filename
	 * @param {function} callback once the image is loaded (optional)
	 */
	static setImage(filename, callback) {
		const exist = !!_container.parentNode;
		const imageId = ++Background._imageId;
		Background._progress = -1;
		Background._removal = null;

		_container.innerHTML = '';
		_container.style.backgroundImage = 'none';
		render();

		if (Array.isArray(filename)) {
			let loadedCount = 0;
			const total = filename.length;
			const divs = [];
			const grid = document.createElement('div');
			coverWithGrid(grid, SCREEN_RATIO);
			_container.appendChild(grid);

			// Pre-create the grid cells in exact order
			for (let i = 0; i < total; i++) {
				const div = document.createElement('div');
				Object.assign(div.style, {
					// One pixel over the next tile: no seam at a fractional size
					width: 'calc(25% + 1px)',
					height: 'calc(33.333% + 1px)',
					marginRight: '-1px',
					marginBottom: '-1px',
					float: 'left',
					backgroundSize: '100% 100%'
				});
				divs.push(div);
				grid.appendChild(div);
			}

			filename.forEach((file, index) => {
				const fullPath = DB.INTERFACE_PATH + file;

				Client.loadFile(
					fullPath,
					url => {
						divs[index].style.backgroundImage = `url(${url})`;
						if (index === 0) {
							const tile = new Image();
							tile.onload = () => coverWithGrid(grid, (tile.width * 4) / (tile.height * 3));
							tile.src = url;
						}

						loadedCount++;
						if (loadedCount === total) {
							if (exist && callback) callback();
						}
					},
					() => {
						loadedCount++;
						if (loadedCount === total) {
							if (exist && callback) callback();
						}
					}
				);
			});
		} else {
			const fullPath = DB.INTERFACE_PATH + filename;
			// Get and load Image
			Client.loadFile(
				fullPath,
				url => {
					if (imageId !== Background._imageId) {
						// Replaced while it was loading
					} else if (Background._loading.includes(filename)) {
						showLoadingImage(url);
					} else {
						Object.assign(_container.style, {
							backgroundImage: `url(${url})`,
							backgroundSize: 'cover'
						});
					}
					if (exist && callback) callback();
				},
				() => {
					if (exist && callback) callback();
				}
			);
		}

		// Add transition only if the background isn't here
		if (!exist) {
			transition(() => {
				document.body.appendChild(_container);
				document.body.appendChild(_canvas);
				if (callback) {
					callback();
				}
			});
		}
	}

	/**
	 * Helper method to return the right login background filename(s) based on packet version.
	 */
	static getLoginBackgroundName() {
		if (PACKETVER.value >= 20221207) {
			return 't_login.jpg';
		}
		if (PACKETVER.value >= 20181114) {
			return [
				't_\xB9\xE8\xB0\xE61-1.bmp',
				't_\xB9\xE8\xB0\xE61-2.bmp',
				't_\xB9\xE8\xB0\xE61-3.bmp',
				't_\xB9\xE8\xB0\xE61-4.bmp',
				't_\xB9\xE8\xB0\xE62-1.bmp',
				't_\xB9\xE8\xB0\xE62-2.bmp',
				't_\xB9\xE8\xB0\xE62-3.bmp',
				't_\xB9\xE8\xB0\xE62-4.bmp',
				't_\xB9\xE8\xB0\xE63-1.bmp',
				't_\xB9\xE8\xB0\xE63-2.bmp',
				't_\xB9\xE8\xB0\xE63-3.bmp',
				't_\xB9\xE8\xB0\xE63-4.bmp'
			];
		}
		return 'bgi_temp.bmp';
	}

	/**
	 * Add versioned login background
	 *
	 * @param {function} callback once the background is display (optional)
	 */
	static setLoginBackground(callback) {
		Background._startup = null;
		Background.setImage(Background.getLoginBackgroundName(), callback);
	}

	/**
	 * @returns {string} one of the loading screens, at random
	 */
	static getLoadingName() {
		const index = Math.floor(Math.random() * Background._loading.length);
		return Background._loading[index] || 'loading01.jpg';
	}

	/**
	 * Add the background shown while the game starts, before the login: the
	 * same loading screen until the login or a map replaces it
	 *
	 * @param {function} callback once the background is display (optional)
	 */
	static setStartup(callback) {
		Background._startup ??= Background.getLoadingName();
		Background.setImage(Background._startup, callback);
	}

	/**
	 * Add loading background
	 *
	 * @param {function} callback once the loading is display (optional)
	 */
	static setLoading(callback) {
		Background._startup = null;
		Background.setImage(Background.getLoadingName(), () => {
			_canvas.style.zIndex = '999';
			Background.setPercent(0.0);

			if (callback) {
				callback();
			}
		});
	}

	/**
	 * Remove background
	 *
	 * @param {function} callback once the overlay hide the window (optional)
	 */
	static remove(callback) {
		const removal = { zIndex: [_container.style.zIndex, _canvas.style.zIndex] };
		Background._removal = removal;

		// Whatever is put on screen during the fade (the map behind, its
		// windows, the touch controls at 1000) stays under the image until
		// the screen is black.
		_container.style.zIndex = '1008';
		_canvas.style.zIndex = '1009';

		transition(() => {
			// A background set during the fade replaces the one this call was removing:
			// it stays, back at the depth it had before the fade.
			if (Background._removal !== removal) {
				[_container.style.zIndex, _canvas.style.zIndex] = removal.zIndex;
			} else {
				Background._removal = null;
				_container.style.zIndex = '0';
				_canvas.style.zIndex = '0';
				if (_container.parentNode) _container.parentNode.removeChild(_container);
				if (_canvas.parentNode) _canvas.parentNode.removeChild(_canvas);
				_container.innerHTML = '';
				_container.style.backgroundImage = 'none';
			}

			if (callback) {
				callback();
			}
		});
	}

	/**
	 * Adding progress bar to background
	 *
	 * @param {number} percent
	 */
	static setPercent(percent) {
		Background._progress = Math.min(Math.floor(percent), 100);

		const width = 240;
		const height = 15;
		const x = Math.floor((_canvas.width - width) * 0.5);
		const y = Math.floor(_canvas.height * 0.75);

		// Draw Rectangle border
		_ctx.fillStyle = 'rgb(0,255,255)';
		_ctx.fillRect(x, y, width, height);

		// Draw Rectangle "empty"
		_ctx.fillStyle = 'rgb(140,140,140)';
		_ctx.fillRect(x + 1, y + 1, width - 2, height - 2);

		// Draw progressbar
		_ctx.fillStyle = 'rgb(66,99,165)';
		_ctx.fillRect(x + 2, y + 2, Math.floor(percent * (width - 4) * 0.01), height - 4);

		// Draw percent
		_ctx.fillStyle = 'rgb(255,255,0)';
		_ctx.fillText(percent + '%', Math.floor((_canvas.width - _ctx.measureText(percent + '%').width) * 0.5), y + 11);
	}
}

/**
 * Play with the overlay
 *
 * @param {function} callback once the overlay hide the window
 */
function transition(callback) {
	const transitionDuration = Configs.get('transitionDuration') ? Configs.get('transitionDuration') : 500;

	if (Background._overlayAnim) {
		Background._overlayAnim.stop();
	}

	// A transition that starts while another is under way carries on from
	// where the overlay is. When a map loads before the fade to its loading
	// image is over, Background.remove runs inside that fade's callback, with
	// the screen already black: there is nothing left to fade.
	let duration = transitionDuration;
	if (_overlay.parentNode) {
		if (parseFloat(_overlay.style.opacity) >= 0.99) {
			duration = 1;
		}
	} else {
		_overlay.style.opacity = '0.01';
		document.body.appendChild(_overlay);
	}

	const anim = animateElement(_overlay, { opacity: 1.0 }, duration, () => {
		callback();

		// The callback started a transition of its own, which now fades back
		if (Background._overlayAnim !== anim) {
			return;
		}

		Background._overlayAnim = animateElement(_overlay, { opacity: 0.01 }, transitionDuration, () => {
			if (_overlay.parentNode) {
				_overlay.parentNode.removeChild(_overlay);
			}
		});
	});
	Background._overlayAnim = anim;
}

/**
 * Export
 */
export default Background;
