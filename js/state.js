/**
 * State Management
 * Observable state for reactive UI updates and undo/redo
 */

class State_Manager {
	constructor() {
		this.state = {
			assets: [],
			selected_assets: new Set(),
			atlas: {
				width: 512,
				height: 512,
				manual_width: 512,
				manual_height: 512,
				power_of_two: true,
				square: false,
				trim_atlas: false
			},
			packing: {
				algorithm: "maxrects",
				heuristic: "BSSF",
				padding: 1,
				allow_rotation: false,
				grid_columns: 0
			},
			output: {
				image_format: "png",
				data_format: "json"
			},
			view: {
				zoom: 1,
				pan_x: 0,
				pan_y: 0,
				show_grid: false
			},
			debug: {
				show_bounds: false,
				show_padding: false,
				show_rotation: false
			},
			packed_sprites: [],
			is_packing: false
		}

		this.listeners = new Map()
		this.undo_stack = []
		this.redo_stack = []
		this.max_history = 50
	}

	/**
	 * Get a value from state by path
	 */
	get(path) {
		const parts = path.split(".")
		let value = this.state

		for (const part of parts) {
			if (value === undefined) {
				return undefined
			}

			value = value[part]
		}

		return value
	}

	/**
	 * Set a value in state by path
	 */
	set(path, value, record_history = true) {
		const parts = path.split(".")
		const last = parts.pop()
		let obj = this.state

		for (const part of parts) {
			if (obj[part] === undefined) {
				obj[part] = {}
			}

			obj = obj[part]
		}

		const old_value = obj[last]

		if (old_value === value) {
			return
		}

		if (record_history) {
			this.push_undo({ path, old_value, new_value: value })
		}

		obj[last] = value
		this.notify(path, value, old_value)
	}

	/**
	 * Subscribe to state changes
	 */
	subscribe(path, callback) {
		if (!this.listeners.has(path)) {
			this.listeners.set(path, [])
		}

		this.listeners.get(path).push(callback)

		// Return unsubscribe function
		return () => {
			const callbacks = this.listeners.get(path)
			const index = callbacks.indexOf(callback)

			if (index > -1) {
				callbacks.splice(index, 1)
			}
		}
	}

	/**
	 * Notify listeners of state change
	 */
	notify(path, new_value, old_value) {
		// Exact path match
		if (this.listeners.has(path)) {
			for (const callback of this.listeners.get(path)) {
				callback(new_value, old_value, path)
			}
		}

		// Parent path wildcards
		const parts = path.split(".")

		for (let i = 1; i <= parts.length; i++) {
			const sub_path = parts.slice(0, i).join(".")
			const wildcard_path = sub_path + ".*"

			if (this.listeners.has(wildcard_path)) {
				for (const callback of this.listeners.get(wildcard_path)) {
					callback(new_value, old_value, path)
				}
			}
		}
	}

	/**
	 * Push to undo stack
	 */
	push_undo(action) {
		this.undo_stack.push(action)
		this.redo_stack = []

		if (this.undo_stack.length > this.max_history) {
			this.undo_stack.shift()
		}

		this.notify("undo_available", this.can_undo(), null)
		this.notify("redo_available", this.can_redo(), null)
	}

	/**
	 * Check if undo is available
	 */
	can_undo() {
		return this.undo_stack.length > 0
	}

	/**
	 * Check if redo is available
	 */
	can_redo() {
		return this.redo_stack.length > 0
	}

	/**
	 * Undo last action
	 */
	undo() {
		if (!this.can_undo()) {
			return
		}

		const action = this.undo_stack.pop()
		this.redo_stack.push(action)
		this.set(action.path, action.old_value, false)

		this.notify("undo_available", this.can_undo(), null)
		this.notify("redo_available", this.can_redo(), null)
	}

	/**
	 * Redo last undone action
	 */
	redo() {
		if (!this.can_redo()) {
			return
		}

		const action = this.redo_stack.pop()
		this.undo_stack.push(action)
		this.set(action.path, action.new_value, false)

		this.notify("undo_available", this.can_undo(), null)
		this.notify("redo_available", this.can_redo(), null)
	}

	/**
	 * Add asset
	 */
	add_asset(asset) {
		const assets = [...this.state.assets, asset]
		this.set("assets", assets)
	}

	/**
	 * Add multiple assets
	 */
	add_assets(new_assets) {
		const assets = [...this.state.assets, ...new_assets]
		this.set("assets", assets)
	}

	/**
	 * Remove assets by id
	 */
	remove_assets(ids) {
		const id_set = new Set(ids)
		const assets = this.state.assets.filter(a => !id_set.has(a.id))
		this.set("assets", assets)

		// Clear selection for removed assets
		const selected = new Set(this.state.selected_assets)

		for (const id of ids) {
			selected.delete(id)
		}

		this.set("selected_assets", selected, false)
	}

	/**
	 * Toggle asset selection
	 */
	toggle_selection(id, multi = false) {
		const selected = new Set(this.state.selected_assets)

		if (multi) {
			if (selected.has(id)) {
				selected.delete(id)
			} else {
				selected.add(id)
			}
		} else {
			selected.clear()
			selected.add(id)
		}

		this.set("selected_assets", selected, false)
	}

	/**
	 * Clear selection
	 */
	clear_selection() {
		this.set("selected_assets", new Set(), false)
	}

	/**
	 * Select all assets
	 */
	select_all() {
		const selected = new Set(this.state.assets.map(a => a.id))
		this.set("selected_assets", selected, false)
	}

	/**
	 * Save settings to localStorage
	 */
	save_settings() {
		const settings = {
			atlas: this.state.atlas,
			packing: this.state.packing,
			output: this.state.output
		}

		try {
			localStorage.setItem("sprite_atlas_settings", JSON.stringify(settings))
		} catch (error) {
			console.warn("Failed to save settings:", error)
		}
	}

	/**
	 * Load settings from localStorage
	 */
	load_settings() {
		try {
			const saved = localStorage.getItem("sprite_atlas_settings")

			if (saved) {
				const settings = JSON.parse(saved)

				// Merge saved settings with defaults
				if (settings.atlas) {
					this.state.atlas = { ...this.state.atlas, ...settings.atlas }
				}

				if (settings.packing) {
					this.state.packing = { ...this.state.packing, ...settings.packing }
				}

				if (settings.output) {
					this.state.output = { ...this.state.output, ...settings.output }
				}

				return true
			}
		} catch (error) {
			console.warn("Failed to load settings:", error)
		}

		return false
	}
}

// Singleton instance
export const state = new State_Manager()

// Load saved settings on startup
state.load_settings()
