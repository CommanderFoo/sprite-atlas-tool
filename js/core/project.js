/**
 * Project Manager
 * Handles project save/load with LocalStorage
 */

import { state } from "../state.js"

export class Project_Manager {
	constructor() {
		this.storage_key = "sprite_atlas_project"
		this.auto_save_interval = null
	}

	/**
	 * Start auto-save interval
	 */
	start_auto_save(interval_ms = 30000) {
		if (this.auto_save_interval) {
			clearInterval(this.auto_save_interval)
		}

		this.auto_save_interval = setInterval(() => {
			this.auto_save()
		}, interval_ms)
	}

	/**
	 * Stop auto-save
	 */
	stop_auto_save() {
		if (this.auto_save_interval) {
			clearInterval(this.auto_save_interval)
			this.auto_save_interval = null
		}
	}

	/**
	 * Auto-save current project to LocalStorage
	 */
	auto_save() {
		try {
			const project = this.export_project()

			if (project.assets.length > 0) {
				localStorage.setItem(this.storage_key, JSON.stringify(project))
				console.log("Project auto-saved")
			}
		} catch (error) {
			console.error("Auto-save failed:", error)
		}
	}

	/**
	 * Load project from LocalStorage if exists
	 */
	load_auto_saved() {
		try {
			const saved = localStorage.getItem(this.storage_key)

			if (saved) {
				const project = JSON.parse(saved)
				return project
			}
		} catch (error) {
			console.error("Failed to load auto-saved project:", error)
		}

		return null
	}

	/**
	 * Clear auto-saved project
	 */
	clear_auto_saved() {
		localStorage.removeItem(this.storage_key)
	}

	/**
	 * Export current project as JSON object
	 */
	export_project() {
		const assets = state.get("assets") || []

		// Store asset metadata without the actual image data
		const asset_data = assets.map(a => ({
			id: a.id,
			name: a.name,
			original_name: a.original_name,
			width: a.width,
			height: a.height,
			data_url: a.data_url // Include data URL for full restore
		}))

		return {
			version: 1,
			created: new Date().toISOString(),
			settings: {
				atlas: {
					width: state.get("atlas.width"),
					height: state.get("atlas.height"),
					power_of_two: state.get("atlas.power_of_two"),
					square: state.get("atlas.square")
				},
				packing: {
					algorithm: state.get("packing.algorithm"),
					padding: state.get("packing.padding"),
					allow_rotation: state.get("packing.allow_rotation"),
					trim_sprites: state.get("packing.trim_sprites")
				},
				output: {
					image_format: state.get("output.image_format"),
					data_format: state.get("output.data_format"),
					background_color: state.get("output.background_color")
				}
			},
			assets: asset_data
		}
	}

	/**
	 * Export project as downloadable JSON file
	 */
	export_project_file(filename = "project.json") {
		const project = this.export_project()
		const json = JSON.stringify(project, null, 2)
		const blob = new Blob([json], { type: "application/json" })
		const url = URL.createObjectURL(blob)

		const link = document.createElement("a")
		link.href = url
		link.download = filename
		document.body.appendChild(link)
		link.click()
		document.body.removeChild(link)
		URL.revokeObjectURL(url)
	}

	/**
	 * Import project from JSON object
	 */
	async import_project(project) {
		if (!project || project.version !== 1) {
			throw new Error("Invalid project format")
		}

		// Restore settings
		if (project.settings) {
			const { atlas, packing, output } = project.settings

			if (atlas) {
				state.set("atlas.width", atlas.width, false)
				state.set("atlas.height", atlas.height, false)
				state.set("atlas.power_of_two", atlas.power_of_two, false)
				state.set("atlas.square", atlas.square, false)
			}

			if (packing) {
				state.set("packing.algorithm", packing.algorithm, false)
				state.set("packing.padding", packing.padding, false)
				state.set("packing.allow_rotation", packing.allow_rotation, false)
				state.set("packing.trim_sprites", packing.trim_sprites, false)
			}

			if (output) {
				state.set("output.image_format", output.image_format, false)
				state.set("output.data_format", output.data_format, false)
				state.set("output.background_color", output.background_color, false)
			}
		}

		// Restore assets
		if (project.assets && project.assets.length > 0) {
			const assets = await this.restore_assets(project.assets)
			state.set("assets", assets, false)
		}
	}

	/**
	 * Restore assets from saved data
	 */
	async restore_assets(asset_data) {
		const assets = []

		for (const data of asset_data) {
			if (!data.data_url) {
				continue
			}

			try {
				const img = await this.load_image_from_url(data.data_url)
				const thumbnail = this.create_thumbnail(img, 80, 80)

				assets.push({
					id: data.id,
					name: data.name,
					original_name: data.original_name,
					width: data.width,
					height: data.height,
					image: img,
					thumbnail: thumbnail,
					data_url: data.data_url,
					trim: null,
					packed: null
				})
			} catch (error) {
				console.error(`Failed to restore asset ${data.name}:`, error)
			}
		}

		return assets
	}

	/**
	 * Load image from data URL
	 */
	load_image_from_url(url) {
		return new Promise((resolve, reject) => {
			const img = new Image()

			img.onload = () => resolve(img)
			img.onerror = () => reject(new Error("Failed to load image"))
			img.src = url
		})
	}

	/**
	 * Create thumbnail from image
	 */
	create_thumbnail(img, max_width, max_height) {
		const canvas = document.createElement("canvas")
		const ctx = canvas.getContext("2d")

		let width = img.width
		let height = img.height

		if (width > max_width || height > max_height) {
			const ratio = Math.min(max_width / width, max_height / height)
			width = Math.floor(width * ratio)
			height = Math.floor(height * ratio)
		}

		canvas.width = width
		canvas.height = height

		ctx.imageSmoothingEnabled = false
		ctx.drawImage(img, 0, 0, width, height)

		return canvas.toDataURL("image/png")
	}
}
