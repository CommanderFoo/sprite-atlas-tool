/**
 * Asset Manager
 * Handles file import, drag-drop, and asset loading
 */

import { state } from "../state.js"

export class Asset_Manager {
	constructor() {
		this.file_input = document.getElementById("file-input")
		this.folder_input = document.getElementById("folder-input")
		this.canvas_container = document.getElementById("canvas-container")
		this.next_id = 1

		this.init()
	}

	init() {
		// File input change handlers
		if (this.file_input) {
			this.file_input.addEventListener("change", (e) => this.handle_files(e.target.files))
		}

		if (this.folder_input) {
			this.folder_input.addEventListener("change", (e) => this.handle_files(e.target.files))
		}

		// Drag and drop
		if (this.canvas_container) {
			this.canvas_container.addEventListener("dragover", (e) => this.on_drag_over(e))
			this.canvas_container.addEventListener("dragleave", (e) => this.on_drag_leave(e))
			this.canvas_container.addEventListener("drop", (e) => this.on_drop(e))
		}

		// Also allow dropping on asset panel
		const asset_panel = document.getElementById("panel-left")

		if (asset_panel) {
			asset_panel.addEventListener("dragover", (e) => this.on_drag_over(e))
			asset_panel.addEventListener("dragleave", (e) => this.on_drag_leave(e))
			asset_panel.addEventListener("drop", (e) => this.on_drop(e))
		}
	}

	/**
	 * Open file selection dialog
	 */
	open_file_dialog() {
		this.file_input?.click()
	}

	/**
	 * Open folder selection dialog
	 */
	open_folder_dialog() {
		this.folder_input?.click()
	}

	/**
	 * Handle drag over event
	 */
	on_drag_over(e) {
		e.preventDefault()
		e.stopPropagation()

		const container = document.getElementById("canvas-container")
		container?.classList.add("drop-active")
	}

	/**
	 * Handle drag leave event
	 */
	on_drag_leave(e) {
		e.preventDefault()
		e.stopPropagation()

		const container = document.getElementById("canvas-container")
		container?.classList.remove("drop-active")
	}

	/**
	 * Handle drop event
	 */
	on_drop(e) {
		e.preventDefault()
		e.stopPropagation()

		const container = document.getElementById("canvas-container")
		container?.classList.remove("drop-active")

		const files = e.dataTransfer?.files

		if (files && files.length > 0) {
			this.handle_files(files)
		}
	}

	/**
	 * Handle file list from input or drop
	 */
	async handle_files(file_list) {
		if (!file_list || file_list.length === 0) {
			return
		}

		const files = Array.from(file_list)
		const image_files = files.filter(f => f.type.startsWith("image/"))

		if (image_files.length === 0) {
			console.warn("No valid image files found")
			return
		}

		const assets = []

		for (const file of image_files) {
			try {
				const asset = await this.load_image(file)
				assets.push(asset)
			} catch (error) {
				console.error(`Failed to load ${file.name}:`, error)
			}
		}

		if (assets.length > 0) {
			state.add_assets(assets)
		}

		// Clear file inputs
		if (this.file_input) {
			this.file_input.value = ""
		}

		if (this.folder_input) {
			this.folder_input.value = ""
		}
	}

	/**
	 * Load a single image file
	 */
	load_image(file) {
		return new Promise((resolve, reject) => {
			const reader = new FileReader()

			reader.onload = (e) => {
				const img = new Image()

				img.onload = () => {
					// Create thumbnail
					const thumbnail = this.create_thumbnail(img, 80, 80)

					const asset = {
						id: this.next_id++,
						name: this.clean_filename(file.name),
						original_name: file.name,
						width: img.width,
						height: img.height,
						image: img,
						thumbnail: thumbnail,
						data_url: e.target.result,

						// Trimming info (calculated later)
						trim: null,

						// Packing result (set by packer)
						packed: null
					}

					resolve(asset)
				}

				img.onerror = () => {
					reject(new Error(`Failed to decode image: ${file.name}`))
				}

				img.src = e.target.result
			}

			reader.onerror = () => {
				reject(new Error(`Failed to read file: ${file.name}`))
			}

			reader.readAsDataURL(file)
		})
	}

	/**
	 * Clean filename for sprite name
	 */
	clean_filename(filename) {
		// Remove extension
		const dot_index = filename.lastIndexOf(".")

		if (dot_index > 0) {
			filename = filename.substring(0, dot_index)
		}

		return filename
	}

	/**
	 * Create a thumbnail from an image
	 */
	create_thumbnail(img, max_width, max_height) {
		const canvas = document.createElement("canvas")
		const ctx = canvas.getContext("2d")

		let width = img.width
		let height = img.height

		// Scale to fit
		if (width > max_width || height > max_height) {
			const ratio = Math.min(max_width / width, max_height / height)
			width = Math.floor(width * ratio)
			height = Math.floor(height * ratio)
		}

		canvas.width = width
		canvas.height = height

		// Disable image smoothing for pixel art
		ctx.imageSmoothingEnabled = false
		ctx.drawImage(img, 0, 0, width, height)

		return canvas.toDataURL("image/png")
	}
}
