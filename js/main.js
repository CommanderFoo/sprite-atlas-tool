/**
 * Main Application Entry Point
 */

import { state } from "./state.js"
import { Resizer, Panel_Toggle } from "./ui/resizer.js"
import { Asset_Manager } from "./core/asset_manager.js"
import { Asset_Panel } from "./ui/asset_panel.js"
import { Canvas_View } from "./ui/canvas_view.js"
import { Settings_Panel } from "./ui/settings_panel.js"
import { Status_Bar } from "./ui/status_bar.js"
import { Keyboard } from "./utils/keyboard.js"
import { Packer } from "./core/packer.js"
import { Exporter } from "./core/exporter.js"
import { Tooltip_Handler } from "./ui/tooltip.js"
import { Help_Panel } from "./ui/help_panel.js"

class App {
	constructor() {
		this.resizer = null
		this.panel_toggle = null
		this.asset_manager = null
		this.asset_panel = null
		this.canvas_view = null
		this.settings_panel = null
		this.status_bar = null
		this.keyboard = null
		this.packer = null
		this.exporter = null
		this.tooltip_handler = null
		this.help_panel = null
	}

	async init() {
		console.log("Sprite Atlas Tool initializing...")

		// Initialize UI components
		this.resizer = new Resizer()
		this.panel_toggle = new Panel_Toggle()

		// Initialize core modules
		this.asset_manager = new Asset_Manager()
		this.packer = new Packer()
		this.exporter = new Exporter()

		// Initialize UI panels
		this.asset_panel = new Asset_Panel()
		this.canvas_view = new Canvas_View()
		this.settings_panel = new Settings_Panel()
		this.status_bar = new Status_Bar()

		// Initialize keyboard shortcuts
		this.keyboard = new Keyboard()

		// Initialize tooltip handler for info icons
		this.tooltip_handler = new Tooltip_Handler()

		// Initialize help & GitHub panel
		this.help_panel = new Help_Panel()

		// Bind top bar buttons
		this.bind_top_bar()

		// Subscribe to asset changes to trigger repacking
		state.subscribe("assets", () => this.on_assets_changed())
		state.subscribe("packing.*", () => this.on_settings_changed())
		state.subscribe("atlas.*", () => this.on_settings_changed())

		// Initial pack if assets exist from previous session
		const assets = state.get("assets") || []
		if (assets.length > 0) {
			await this.repack()
		}

		// Auto fit on load - use a short delay to ensure layout is settled
		setTimeout(() => {
			this.canvas_view?.fit_to_view()
		}, 100)

		console.log("Sprite Atlas Tool ready!")
	}

	bind_top_bar() {
		// Import buttons
		const btn_import = document.getElementById("btn-import-images")
		const btn_import_folder = document.getElementById("btn-import-folder")
		const btn_import_empty = document.getElementById("btn-import-empty")

		if (btn_import) {
			btn_import.addEventListener("click", () => this.asset_manager.open_file_dialog())
		}

		if (btn_import_folder) {
			btn_import_folder.addEventListener("click", () => this.asset_manager.open_folder_dialog())
		}

		if (btn_import_empty) {
			btn_import_empty.addEventListener("click", () => this.asset_manager.open_file_dialog())
		}

		// Clear all button
		const btn_clear = document.getElementById("btn-clear-all")

		if (btn_clear) {
			btn_clear.addEventListener("click", () => this.clear_all())
		}

		// Export buttons
		const btn_export = document.getElementById("btn-export-atlas")
		const btn_export_data = document.getElementById("btn-export-data")

		if (btn_export) {
			btn_export.addEventListener("click", () => this.export_atlas())
		}

		if (btn_export_data) {
			btn_export_data.addEventListener("click", () => this.export_data())
		}

		// Undo/Redo
		const btn_undo = document.getElementById("btn-undo")
		const btn_redo = document.getElementById("btn-redo")

		if (btn_undo) {
			btn_undo.addEventListener("click", () => state.undo())
		}

		if (btn_redo) {
			btn_redo.addEventListener("click", () => state.redo())
		}

		// Update undo/redo button states
		state.subscribe("undo_available", (available) => {
			if (btn_undo) {
				btn_undo.disabled = !available
			}
		})

		state.subscribe("redo_available", (available) => {
			if (btn_redo) {
				btn_redo.disabled = !available
			}
		})

		// Zoom controls
		const btn_zoom_in = document.getElementById("btn-zoom-in")
		const btn_zoom_out = document.getElementById("btn-zoom-out")
		const btn_zoom_level = document.getElementById("btn-zoom-level")
		const btn_fit = document.getElementById("btn-fit")

		if (btn_zoom_in) {
			btn_zoom_in.addEventListener("click", () => this.canvas_view?.zoom_in())
		}

		if (btn_zoom_out) {
			btn_zoom_out.addEventListener("click", () => this.canvas_view?.zoom_out())
		}

		if (btn_zoom_level) {
			btn_zoom_level.addEventListener("click", () => this.canvas_view?.reset_zoom())
		}

		if (btn_fit) {
			btn_fit.addEventListener("click", () => this.canvas_view?.fit_to_view())
		}

		// Grid toggle
		const chk_grid = document.getElementById("chk-grid")

		if (chk_grid) {
			chk_grid.addEventListener("change", (e) => {
				state.set("view.show_grid", e.target.checked, false)
				this.canvas_view?.render()
			})
		}
	}

	on_assets_changed() {
		// Repack when assets change
		this.repack()
	}

	on_settings_changed() {
		// Repack when settings change
		this.repack()
	}

	async repack() {
		const assets = this.asset_panel?.get_display_assets() || []

		if (!assets || assets.length === 0) {
			state.set("packed_sprites", [], false)
			this.canvas_view?.render()
			return
		}

		state.set("is_packing", true, false)

		try {
			const packed = await this.packer.pack(assets)
			state.set("packed_sprites", packed, false)

			// Warning if overflow
			if (packed.length < assets.length) {
				const diff = assets.length - packed.length
				this.status_bar?.show_warning(`Warning: ${diff} sprite${diff > 1 ? "s" : ""} did not fit in the atlas.`)
			} else {
				// Clear any previous overflow warnings (but not unrelated info messages)
				if (this.status_bar?.message?.textContent?.includes("fit in the atlas")) {
					this.status_bar.clear_message()
				}
			}

			this.canvas_view?.render()
		} catch (error) {
			console.error("Packing error:", error)
			this.status_bar?.show_error("Packing failed: " + error.message)
		} finally {
			state.set("is_packing", false, false)
		}
	}

	async export_atlas() {
		try {
			this.status_bar?.show_message("Exporting atlas...")

			const blob = await this.exporter.export_image()
			const format = state.get("output.image_format") || "png"
			const filename = `atlas.${format}`

			this.exporter.download_blob(blob, filename)
			this.status_bar?.show_message(`Exported ${filename}`)
		} catch (error) {
			console.error("Export error:", error)
			this.status_bar?.show_error("Export failed: " + error.message)
		}
	}

	export_data() {
		try {
			this.status_bar?.show_message("Exporting data...")

			const data = this.exporter.export_data()
			const format = state.get("output.data_format") || "json"

			let filename = "atlas"

			switch (format) {
				case "unity":
					filename = "atlas-unity.json"
					break

				case "texturepacker":
					filename = "atlas-texturepacker.json"
					break

				default:
					filename = "atlas.json"
			}

			this.exporter.download_text(data, filename)
			this.status_bar?.show_message(`Exported ${filename}`)
		} catch (error) {
			console.error("Export error:", error)
			this.status_bar?.show_error("Export failed: " + error.message)
		}
	}

	/**
	 * Clear all assets and reset canvas
	 */
	clear_all() {
		const assets = state.get("assets") || []

		if (assets.length === 0) {
			return
		}

		// Clear selection first
		state.clear_selection()

		// Clear assets - use true to trigger subscribers
		state.set("assets", [])
		state.set("packed_sprites", [], false)

		// Re-render canvas
		this.canvas_view?.render()

		this.status_bar?.show_message("Cleared all assets")
	}
}

// Initialize app when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
	const app = new App()
	app.init()

	// Make app globally accessible for debugging
	window.sprite_atlas_app = app
})
