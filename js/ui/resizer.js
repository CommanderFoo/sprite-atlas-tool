/**
 * Panel Resizer
 * Handles drag-to-resize functionality for panels
 */

export class Resizer {
	constructor() {
		this.active_resizer = null
		this.start_x = 0
		this.start_width = 0
		this.panel = null
		this.is_left = false

		this.init()
	}

	init() {
		const resizers = document.querySelectorAll(".resizer")

		for (const resizer of resizers) {
			resizer.addEventListener("mousedown", this.on_mouse_down.bind(this))
		}

		document.addEventListener("mousemove", this.on_mouse_move.bind(this))
		document.addEventListener("mouseup", this.on_mouse_up.bind(this))
	}

	on_mouse_down(e) {
		e.preventDefault()

		const resizer = e.target
		const panel_id = resizer.dataset.panel
		const panel = document.getElementById(panel_id)

		if (!panel) {
			return
		}

		this.active_resizer = resizer
		this.panel = panel
		this.start_x = e.clientX
		this.start_width = panel.offsetWidth
		this.is_left = panel.classList.contains("panel-left")

		resizer.classList.add("active")
		document.body.style.cursor = "col-resize"
		document.body.style.userSelect = "none"
	}

	on_mouse_move(e) {
		if (!this.active_resizer) {
			return
		}

		const delta = e.clientX - this.start_x
		let new_width

		if (this.is_left) {
			// Left panel: larger when dragging right
			new_width = this.start_width + delta
		} else {
			// Right panel: larger when dragging left
			new_width = this.start_width - delta
		}

		// Get min/max from CSS variables
		const style = getComputedStyle(document.documentElement)
		const min_width = parseInt(style.getPropertyValue("--panel-min-width")) || 200
		const max_width = parseInt(style.getPropertyValue("--panel-max-width")) || 400

		// Clamp width
		new_width = Math.max(min_width, Math.min(max_width, new_width))
		this.panel.style.width = `${new_width}px`
	}

	on_mouse_up() {
		if (!this.active_resizer) {
			return
		}

		this.active_resizer.classList.remove("active")
		this.active_resizer = null
		this.panel = null

		document.body.style.cursor = ""
		document.body.style.userSelect = ""
	}
}

/**
 * Panel Toggle (kept for future use, buttons removed from UI)
 */
export class Panel_Toggle {
	constructor() {
		// No initialization needed - toggle buttons removed
	}
}
