/**
 * Keyboard Shortcuts
 * Global keyboard handler for the application
 */

import { state } from "../state.js"

export class Keyboard {
	constructor() {
		this.init()
	}

	init() {
		document.addEventListener("keydown", (e) => this.on_keydown(e))
	}

	/**
	 * Handle keydown event
	 */
	on_keydown(e) {
		// Ignore if typing in input field
		if (e.target.matches("input, textarea, select")) {
			return
		}

		const ctrl_or_cmd = e.ctrlKey || e.metaKey

		// Ctrl+I - Import images
		if (ctrl_or_cmd && e.key === "i") {
			e.preventDefault()
			document.getElementById("file-input")?.click()
			return
		}

		// Ctrl+E - Export atlas
		if (ctrl_or_cmd && e.key === "e") {
			e.preventDefault()
			document.getElementById("btn-export-atlas")?.click()
			return
		}

		// Ctrl+Z - Undo
		if (ctrl_or_cmd && e.key === "z" && !e.shiftKey) {
			e.preventDefault()
			state.undo()
			return
		}

		// Ctrl+Y or Ctrl+Shift+Z - Redo
		if ((ctrl_or_cmd && e.key === "y") || (ctrl_or_cmd && e.shiftKey && e.key === "z")) {
			e.preventDefault()
			state.redo()
			return
		}

		// Ctrl+A - Select all
		if (ctrl_or_cmd && e.key === "a") {
			e.preventDefault()
			state.select_all()
			return
		}

		// Delete or Backspace - Remove selected assets
		if (e.key === "Delete" || e.key === "Backspace") {
			e.preventDefault()
			const selected = state.get("selected_assets") || new Set()

			if (selected.size > 0) {
				state.remove_assets(Array.from(selected))
			}

			return
		}

		// Escape - Clear selection
		if (e.key === "Escape") {
			e.preventDefault()
			state.clear_selection()
			return
		}

		// + / = - Zoom in
		if (e.key === "+" || e.key === "=") {
			e.preventDefault()
			// Will be handled by canvas via event dispatch
			window.dispatchEvent(new CustomEvent("sprite-atlas:zoom-in"))
			return
		}

		// - - Zoom out
		if (e.key === "-") {
			e.preventDefault()
			window.dispatchEvent(new CustomEvent("sprite-atlas:zoom-out"))
			return
		}

		// 0 - Reset zoom
		if (e.key === "0") {
			e.preventDefault()
			window.dispatchEvent(new CustomEvent("sprite-atlas:zoom-reset"))
			return
		}

		// G - Toggle grid
		if (e.key === "g" || e.key === "G") {
			e.preventDefault()
			const current = state.get("view.show_grid")
			state.set("view.show_grid", !current, false)

			const chk = document.getElementById("chk-grid")

			if (chk) {
				chk.checked = !current
			}

			return
		}

		// F - Fit to view
		if (e.key === "f" || e.key === "F") {
			e.preventDefault()
			window.dispatchEvent(new CustomEvent("sprite-atlas:fit-to-view"))
			return
		}
	}
}
