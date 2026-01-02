/**
 * Asset Panel
 * Manages the asset list UI in the left panel with drag reordering
 */

import { state } from "../state.js"

export class Asset_Panel {
	constructor() {
		this.list_container = document.getElementById("asset-list")
		this.empty_state = document.getElementById("asset-empty")
		this.count_element = document.getElementById("asset-count")
		this.search_input = document.getElementById("asset-search")
		this.sort_button = document.getElementById("btn-sort")

		this.sort_mode = "import" // import, name, size
		this.filter_text = ""

		// Drag state
		this.dragged_id = null
		this.dragged_element = null
		this.drag_over_id = null
		this.drag_position = null // "top" or "bottom"
		this.is_dragging = false // Prevent render during drag

		this.init()
	}

	init() {
		// Subscribe to asset changes
		state.subscribe("assets", () => {
			// Don't re-render during drag operation
			if (!this.is_dragging) {
				this.render()
			}
		})

		state.subscribe("selected_assets", () => this.update_selection())

		// Search input
		if (this.search_input) {
			this.search_input.addEventListener("input", (e) => {
				this.filter_text = e.target.value.toLowerCase()
				this.render()
			})
		}

		// Sort button
		if (this.sort_button) {
			this.sort_button.addEventListener("click", () => this.cycle_sort())
		}

		// Initial render
		this.render()
	}

	/**
	 * Get assets in their current display order (filtered and sorted)
	 */
	get_display_assets() {
		const assets = state.get("assets") || []
		let filtered = assets

		if (this.filter_input?.value) {
			const text = this.filter_input.value.toLowerCase()
			filtered = assets.filter(a => a.name.toLowerCase().includes(text))
		}

		return this.sort_assets([...filtered])
	}

	/**
	 * Render the asset list
	 */
	render() {
		const assets = state.get("assets") || []
		const filtered = this.get_display_assets()

		// Update count
		if (this.count_element) {
			this.count_element.textContent = assets.length.toString()
		}

		if (this.empty_state) {
			this.empty_state.style.display = assets.length === 0 ? "" : "none"
		}

		if (assets.length === 0) {
			// Clear the list but keep empty state
			const list = this.list_container.querySelector(".asset-list")

			if (list) {
				list.innerHTML = ""
			}

			return
		}

		// Build list HTML
		const selected = state.get("selected_assets") || new Set()
		let html = "<div class=\"asset-list\">"

		for (const asset of filtered) {
			const is_selected = selected.has(asset.id)

			html += `
				<div class="asset-item${is_selected ? " selected" : ""}" data-id="${asset.id}" draggable="true">
					<div class="asset-drag-handle" title="Drag to reorder">
						<svg viewBox="0 0 16 16" fill="currentColor">
							<circle cx="5" cy="3" r="1.5"/>
							<circle cx="11" cy="3" r="1.5"/>
							<circle cx="5" cy="8" r="1.5"/>
							<circle cx="11" cy="8" r="1.5"/>
							<circle cx="5" cy="13" r="1.5"/>
							<circle cx="11" cy="13" r="1.5"/>
						</svg>
					</div>
					<div class="asset-thumbnail">
						<img src="${asset.thumbnail}" alt="${asset.name}">
					</div>
					<div class="asset-info">
						<div class="asset-name" title="${asset.original_name}">${asset.name}</div>
						<div class="asset-dimensions">${asset.width} × ${asset.height}</div>
					</div>
					<div class="asset-remove" title="Remove sprite" data-id="${asset.id}">
						<svg viewBox="0 0 16 16" fill="currentColor">
							<path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z"/>
						</svg>
					</div>
				</div>
			`
		}

		html += "</div>"

		// Update DOM
		this.list_container.innerHTML = html

		// Add event handlers
		const items = this.list_container.querySelectorAll(".asset-item")

		for (const item of items) {
			item.addEventListener("click", (e) => this.on_item_click(e))

			// Drag events - all on item for proper drop target handling
			item.addEventListener("dragstart", (e) => this.on_drag_start(e))
			item.addEventListener("dragend", (e) => this.on_drag_end(e))
			item.addEventListener("dragover", (e) => this.on_drag_over(e))
			item.addEventListener("dragleave", (e) => this.on_drag_leave(e))
			item.addEventListener("drop", (e) => this.on_drop(e))
		}

		// Remove buttons
		const remove_btns = this.list_container.querySelectorAll(".asset-remove")

		for (const btn of remove_btns) {
			btn.addEventListener("click", (e) => this.on_remove_click(e))
		}
	}

	/**
	 * Handle item removal click
	 */
	on_remove_click(e) {
		e.stopPropagation() // Prevent selection

		const id = parseInt(e.currentTarget.dataset.id, 10)

		if (!isNaN(id)) {
			state.remove_assets([id])
		}
	}

	/**
	 * Handle item click for selection
	 */
	on_item_click(e) {
		// Ignore clicks on drag handle
		if (e.target.closest(".asset-drag-handle")) {
			return
		}

		const item = e.currentTarget
		const id = parseInt(item.dataset.id, 10)
		const multi = e.ctrlKey || e.metaKey

		state.toggle_selection(id, multi)
	}

	/**
	 * Handle drag start
	 */
	on_drag_start(e) {
		const item = e.currentTarget

		this.dragged_id = parseInt(item.dataset.id, 10)
		this.dragged_element = item
		this.is_dragging = true

		item.classList.add("dragging")

		e.dataTransfer.effectAllowed = "move"
		e.dataTransfer.setData("text/plain", this.dragged_id.toString())
	}

	/**
	 * Handle drag end
	 */
	on_drag_end(e) {
		const item = e.currentTarget
		item.classList.remove("dragging")

		this.is_dragging = false
		this.dragged_id = null
		this.dragged_element = null
		this.clear_drag_indicators()

		// Now trigger a render to sync UI with state
		this.render()
	}

	/**
	 * Handle drag over
	 */
	on_drag_over(e) {
		e.preventDefault()
		e.dataTransfer.dropEffect = "move"

		const item = e.currentTarget
		const id = parseInt(item.dataset.id, 10)

		if (id === this.dragged_id) {
			return
		}

		// Determine if we're on the top or bottom half
		const rect = item.getBoundingClientRect()
		const mid_y = rect.top + rect.height / 2
		const position = e.clientY < mid_y ? "top" : "bottom"

		// Only update if changed
		if (this.drag_over_id !== id || this.drag_position !== position) {
			this.clear_drag_indicators()
			this.drag_over_id = id
			this.drag_position = position

			if (position === "top") {
				item.classList.add("drag-over")
			} else {
				item.classList.add("drag-over-bottom")
			}
		}
	}

	/**
	 * Handle drag leave
	 */
	on_drag_leave(e) {
		const item = e.currentTarget

		// Only clear if we're actually leaving the item
		if (!item.contains(e.relatedTarget)) {
			item.classList.remove("drag-over", "drag-over-bottom")
		}
	}

	/**
	 * Handle drop
	 */
	on_drop(e) {
		e.preventDefault()
		e.stopPropagation()

		const target_item = e.currentTarget
		const target_id = parseInt(target_item.dataset.id, 10)

		if (this.dragged_id === null || target_id === this.dragged_id) {
			this.clear_drag_indicators()
			return
		}

		// Reorder assets
		const assets = [...(state.get("assets") || [])]
		const dragged_index = assets.findIndex(a => a.id === this.dragged_id)
		const target_index = assets.findIndex(a => a.id === target_id)

		if (dragged_index === -1 || target_index === -1) {
			this.clear_drag_indicators()
			return
		}

		// Remove dragged item
		const [dragged_asset] = assets.splice(dragged_index, 1)

		// Calculate new index after removal
		let insert_index = target_index

		// Account for the removal shifting indices
		if (dragged_index < target_index) {
			insert_index = target_index - 1
		}

		// Adjust for drop position
		if (this.drag_position === "bottom") {
			insert_index += 1
		}

		// Ensure valid bounds
		insert_index = Math.max(0, Math.min(assets.length, insert_index))

		// Insert at new position
		assets.splice(insert_index, 0, dragged_asset)

		// Update state - use true to trigger subscribers (canvas repack)
		state.set("assets", assets)

		// Switch to import sort mode so the manual order is reflected in UI
		this.sort_mode = "import"

		if (this.sort_button) {
			this.sort_button.title = "Sort: import"
		}

		this.clear_drag_indicators()
	}

	/**
	 * Clear all drag indicators
	 */
	clear_drag_indicators() {
		const items = this.list_container.querySelectorAll(".asset-item")

		for (const item of items) {
			item.classList.remove("drag-over", "drag-over-bottom")
		}

		this.drag_over_id = null
		this.drag_position = null
	}

	/**
	 * Update selection state without full re-render
	 */
	update_selection() {
		const selected = state.get("selected_assets") || new Set()
		const items = this.list_container.querySelectorAll(".asset-item")

		for (const item of items) {
			const id = parseInt(item.dataset.id, 10)

			if (selected.has(id)) {
				item.classList.add("selected")
			} else {
				item.classList.remove("selected")
			}
		}
	}

	/**
	 * Sort assets by current mode
	 */
	sort_assets(assets) {
		switch (this.sort_mode) {
			case "name":
				return assets.sort((a, b) => a.name.localeCompare(b.name))

			case "size":
				// Sort by area (largest first)
				return assets.sort((a, b) => (b.width * b.height) - (a.width * a.height))

			case "width":
				return assets.sort((a, b) => b.width - a.width)

			case "height":
				return assets.sort((a, b) => b.height - a.height)

			case "maxside":
				return assets.sort((a, b) => Math.max(b.width, b.height) - Math.max(a.width, a.height))

			case "aspect":
				return assets.sort((a, b) => (b.width / b.height) - (a.width / a.height))

			case "import":
			default:
				// Already in import order
				return assets
		}
	}

	/**
	 * Cycle through sort modes
	 */
	cycle_sort() {
		const modes = ["import", "name", "size", "width", "height", "maxside", "aspect"]
		const index = modes.indexOf(this.sort_mode)
		this.sort_mode = modes[(index + 1) % modes.length]

		// Update button title
		if (this.sort_button) {
			this.sort_button.title = `Sort: ${this.sort_mode}`
		}

		// Re-render and trigger repack if needed
		this.render()
		state.set("assets", [...state.get("assets")])
	}
}
