/**
 * Settings Panel
 * Handles the right panel settings UI
 */

import { state } from "../state.js"

export class Settings_Panel {
	constructor() {
		// Atlas settings
		this.atlas_width = document.getElementById("atlas-width")
		this.atlas_height = document.getElementById("atlas-height")
		this.power_of_two = document.getElementById("power-of-two")
		this.square_atlas = document.getElementById("square-atlas")
		this.trim_atlas = document.getElementById("trim-atlas")

		// Packing settings
		this.pack_algorithm = document.getElementById("pack-algorithm")
		this.pack_heuristic = document.getElementById("pack-heuristic")
		this.heuristic_row = document.getElementById("heuristic-row")
		this.grid_columns = document.getElementById("grid-columns")
		this.grid_columns_row = document.getElementById("grid-columns-row")
		this.padding = document.getElementById("padding")
		this.allow_rotation = document.getElementById("allow-rotation")

		// Output settings
		this.background_color = document.getElementById("background-color")
		this.custom_bg_row = document.getElementById("custom-bg-row")
		this.custom_bg_color = document.getElementById("custom-bg-color")
		this.output_format = document.getElementById("output-format")
		this.data_format = document.getElementById("data-format")

		// Debug settings
		this.dbg_show_bounds = document.getElementById("dbg-show-bounds")
		this.dbg_show_padding = document.getElementById("dbg-show-padding")
		this.dbg_show_rotation = document.getElementById("dbg-show-rotation")

		this.init()
	}

	init() {
		// Atlas settings
		if (this.atlas_width) {
			this.atlas_width.addEventListener("change", () => this.on_atlas_size_change())
		}

		if (this.atlas_height) {
			this.atlas_height.addEventListener("change", () => this.on_atlas_size_change())
		}

		if (this.power_of_two) {
			this.power_of_two.addEventListener("change", (e) => {
				state.set("atlas.power_of_two", e.target.checked)
				this.validate_atlas_size()
			})
		}

		if (this.square_atlas) {
			this.square_atlas.addEventListener("change", (e) => {
				state.set("atlas.square", e.target.checked)
				this.validate_atlas_size()
			})
		}

		if (this.trim_atlas) {
			this.trim_atlas.addEventListener("change", (e) => {
				const is_trim = e.target.checked
				state.set("atlas.trim_atlas", is_trim)

				// If turning OFF trim, restore manual sizes
				if (!is_trim) {
					state.set("atlas.width", state.get("atlas.manual_width") || 512, false)
					state.set("atlas.height", state.get("atlas.manual_height") || 512, false)
					this.apply_from_state()
				}

				this.update_visibility()
			})
		}

		// Packing settings
		if (this.pack_algorithm) {
			this.pack_algorithm.addEventListener("change", (e) => {
				state.set("packing.algorithm", e.target.value)
				this.update_visibility()
			})
		}

		if (this.pack_heuristic) {
			this.pack_heuristic.addEventListener("change", (e) => {
				state.set("packing.heuristic", e.target.value)
			})
		}

		if (this.grid_columns) {
			this.grid_columns.addEventListener("change", (e) => {
				state.set("packing.grid_columns", parseInt(e.target.value, 10) || 0)
			})
		}

		if (this.padding) {
			this.padding.addEventListener("change", (e) => {
				state.set("packing.padding", parseInt(e.target.value, 10) || 0)
			})
		}

		if (this.allow_rotation) {
			this.allow_rotation.addEventListener("change", (e) => {
				state.set("packing.allow_rotation", e.target.checked)
			})
		}

		// Output settings - background color
		if (this.background_color) {
			this.background_color.addEventListener("change", (e) => {
				const value = e.target.value

				if (value === "custom") {
					// Show custom color picker
					if (this.custom_bg_row) {
						this.custom_bg_row.style.display = ""
					}

					// Use the current custom color value
					const custom_color = this.custom_bg_color?.value || "#ffffff"
					state.set("output.background_color", custom_color, false)
				} else {
					// Hide custom color picker
					if (this.custom_bg_row) {
						this.custom_bg_row.style.display = "none"
					}

					state.set("output.background_color", value, false)
				}
			})
		}

		if (this.custom_bg_color) {
			this.custom_bg_color.addEventListener("input", (e) => {
				state.set("output.background_color", e.target.value, false)
			})
		}

		if (this.output_format) {
			this.output_format.addEventListener("change", (e) => {
				state.set("output.image_format", e.target.value)
			})
		}

		if (this.data_format) {
			this.data_format.addEventListener("change", (e) => {
				state.set("output.data_format", e.target.value)
			})
		}

		// Apply saved settings to UI
		this.apply_from_state()

		// Auto-save settings when they change
		state.subscribe("atlas.*", () => state.save_settings())
		state.subscribe("packing.*", () => state.save_settings())
		state.subscribe("output.*", () => state.save_settings())
		state.subscribe("debug.*", () => state.save_settings())

		// Debug settings listeners
		if (this.dbg_show_bounds) {
			this.dbg_show_bounds.addEventListener("change", (e) => {
				state.set("debug.show_bounds", e.target.checked)
			})
		}

		if (this.dbg_show_padding) {
			this.dbg_show_padding.addEventListener("change", (e) => {
				state.set("debug.show_padding", e.target.checked)
			})
		}

		if (this.dbg_show_rotation) {
			this.dbg_show_rotation.addEventListener("change", (e) => {
				state.set("debug.show_rotation", e.target.checked)
			})
		}
	}

	/**
	 * Handle atlas size change
	 */
	on_atlas_size_change() {
		let width = parseInt(this.atlas_width?.value, 10) || 512
		let height = parseInt(this.atlas_height?.value, 10) || 512

		// Clamp values
		width = Math.max(64, Math.min(8192, width))
		height = Math.max(64, Math.min(8192, height))

		// Apply power of two constraint
		if (state.get("atlas.power_of_two")) {
			width = this.nearest_power_of_two(width)
			height = this.nearest_power_of_two(height)
		}

		// Apply square constraint
		if (state.get("atlas.square")) {
			const max = Math.max(width, height)
			width = max
			height = max
		}

		// Update inputs
		if (this.atlas_width) {
			this.atlas_width.value = width
		}

		if (this.atlas_height) {
			this.atlas_height.value = height
		}

		// Update state
		state.set("atlas.width", width)
		state.set("atlas.height", height)

		// Also update manual size if trim is off
		if (!state.get("atlas.trim_atlas")) {
			state.set("atlas.manual_width", width, false)
			state.set("atlas.manual_height", height, false)
		}
	}

	/**
	 * Validate and adjust atlas size based on constraints
	 */
	validate_atlas_size() {
		// Re-apply constraints
		this.on_atlas_size_change()
	}

	/**
	 * Find nearest power of two value
	 */
	nearest_power_of_two(value) {
		const log = Math.log2(value)
		const lower = Math.pow(2, Math.floor(log))
		const upper = Math.pow(2, Math.ceil(log))

		// Return the closer one
		return (value - lower < upper - value) ? lower : upper
	}

	/**
	 * Apply settings from state to UI elements
	 */
	apply_from_state() {
		// Atlas settings
		if (this.atlas_width) {
			this.atlas_width.value = state.get("atlas.width") || 512
		}

		if (this.atlas_height) {
			this.atlas_height.value = state.get("atlas.height") || 512
		}

		if (this.power_of_two) {
			this.power_of_two.checked = state.get("atlas.power_of_two") ?? true
		}

		if (this.square_atlas) {
			this.square_atlas.checked = state.get("atlas.square") ?? false
		}

		if (this.trim_atlas) {
			this.trim_atlas.checked = state.get("atlas.trim_atlas") ?? false
		}

		// Packing settings
		if (this.pack_algorithm) {
			this.pack_algorithm.value = state.get("packing.algorithm") || "maxrects"
		}

		if (this.padding) {
			this.padding.value = state.get("packing.padding") ?? 1
		}

		if (this.allow_rotation) {
			this.allow_rotation.checked = state.get("packing.allow_rotation") ?? false
		}

		if (this.pack_heuristic) {
			this.pack_heuristic.value = state.get("packing.heuristic") || "BSSF"
		}

		if (this.grid_columns) {
			this.grid_columns.value = state.get("packing.grid_columns") || 0
		}

		this.update_visibility()

		// Output settings
		const bg_color = state.get("output.background_color") || "transparent"

		if (this.background_color) {
			// Check if it's a preset value or custom
			const presets = ["transparent", "#ffffff", "#000000", "#ff00ff"]

			if (presets.includes(bg_color)) {
				this.background_color.value = bg_color

				if (this.custom_bg_row) {
					this.custom_bg_row.style.display = "none"
				}
			} else {
				this.background_color.value = "custom"

				if (this.custom_bg_row) {
					this.custom_bg_row.style.display = ""
				}

				if (this.custom_bg_color) {
					this.custom_bg_color.value = bg_color
				}
			}
		}

		if (this.output_format) {
			this.output_format.value = state.get("output.image_format") || "png"
		}

		if (this.data_format) {
			this.data_format.value = state.get("output.data_format") || "json"
		}

		// Debug settings
		if (this.dbg_show_bounds) {
			this.dbg_show_bounds.checked = state.get("debug.show_bounds") ?? false
		}

		if (this.dbg_show_padding) {
			this.dbg_show_padding.checked = state.get("debug.show_padding") ?? false
		}

		if (this.dbg_show_rotation) {
			this.dbg_show_rotation.checked = state.get("debug.show_rotation") ?? false
		}
	}

	/**
	 * Update visibility of algorithm-specific settings
	 */
	update_visibility() {
		if (!this.pack_algorithm) {
			return
		}

		const algo = this.pack_algorithm.value

		// Heuristic visibility (MaxRects and Guillotine could use it, but for now just MaxRects)
		if (this.heuristic_row) {
			this.heuristic_row.style.display = (algo === "maxrects") ? "" : "none"
		}

		// Grid settings visibility
		if (this.grid_columns_row) {
			this.grid_columns_row.style.display = (algo === "grid") ? "" : "none"
		}

		// Rotation visibility (usually disable for Grid)
		const rotation_row = this.allow_rotation?.closest(".form-row")

		if (rotation_row) {
			rotation_row.style.visibility = (algo === "grid") ? "hidden" : "visible"
		}

		// Disable manual size inputs if Auto-Trim is on
		const is_trim = state.get("atlas.trim_atlas")
		if (this.atlas_width) this.atlas_width.disabled = is_trim
		if (this.atlas_height) this.atlas_height.disabled = is_trim
	}
}
