/**
 * Status Bar
 * Displays atlas stats and messages in the bottom bar
 */

import { state } from "../state.js"

export class Status_Bar {
	constructor() {
		this.resolution = document.getElementById("status-resolution")
		this.sprites = document.getElementById("status-sprites")
		this.usage = document.getElementById("status-usage")
		this.message = document.getElementById("status-message")

		this.message_timeout = null

		this.init()
	}

	init() {
		// Subscribe to state changes
		state.subscribe("atlas.*", () => this.update_resolution())
		state.subscribe("assets", () => this.update_sprites())
		state.subscribe("packed_sprites", () => this.update_usage())

		// Initial update
		this.update_resolution()
		this.update_sprites()
		this.update_usage()
	}

	/**
	 * Update resolution display
	 */
	update_resolution() {
		if (!this.resolution) {
			return
		}

		const width = state.get("atlas.width") || 512
		const height = state.get("atlas.height") || 512

		this.resolution.textContent = `${width} × ${height}`
	}

	/**
	 * Update sprite count display
	 */
	update_sprites() {
		if (!this.sprites) {
			return
		}

		const assets = state.get("assets") || []
		this.sprites.textContent = assets.length.toString()
	}

	/**
	 * Update usage percentage display
	 */
	update_usage() {
		if (!this.usage) {
			return
		}

		const packed = state.get("packed_sprites") || []
		const atlas_width = state.get("atlas.width") || 512
		const atlas_height = state.get("atlas.height") || 512
		const total_area = atlas_width * atlas_height

		if (packed.length === 0 || total_area === 0) {
			this.usage.textContent = "0%"
			return
		}

		let used_area = 0

		for (const sprite of packed) {
			used_area += sprite.width * sprite.height
		}

		const percent = Math.round((used_area / total_area) * 100)
		this.usage.textContent = `${percent}%`
	}

	/**
	 * Show a status message
	 */
	show_message(text, type = "info") {
		if (!this.message) {
			return
		}

		this.message.textContent = text
		this.message.className = "status-message"

		if (type === "warning") {
			this.message.classList.add("warning")
		} else if (type === "error") {
			this.message.classList.add("error")
		}

		// Clear after 5 seconds
		if (this.message_timeout) {
			clearTimeout(this.message_timeout)
		}

		this.message_timeout = setTimeout(() => {
			this.message.textContent = ""
			this.message.className = "status-message"
		}, 5000)
	}

	/**
	 * Show a warning message
	 */
	show_warning(text) {
		this.show_message(text, "warning")
	}

	/**
	 * Show an error message
	 */
	show_error(text) {
		this.show_message(text, "error")
	}

	/**
	 * Clear message
	 */
	clear_message() {
		if (!this.message) {
			return
		}

		this.message.textContent = ""
		this.message.className = "status-message"

		if (this.message_timeout) {
			clearTimeout(this.message_timeout)
			this.message_timeout = null
		}
	}
}
