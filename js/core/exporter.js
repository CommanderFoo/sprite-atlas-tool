/**
 * Exporter
 * Handles atlas image and data export
 */

import { state } from "../state.js"

export class Exporter {
	constructor() {
		// Nothing to initialize
	}

	/**
	 * Export the atlas as an image file
	 */
	async export_image() {
		const packed = state.get("packed_sprites") || []

		if (packed.length === 0) {
			throw new Error("No sprites to export")
		}

		const atlas_width = state.get("atlas.width") || 512
		const atlas_height = state.get("atlas.height") || 512
		const format = state.get("output.image_format") || "png"
		const bg_color = state.get("output.background_color") || "transparent"

		// Create offscreen canvas
		const canvas = document.createElement("canvas")
		canvas.width = atlas_width
		canvas.height = atlas_height

		const ctx = canvas.getContext("2d")

		// Draw background
		if (bg_color !== "transparent") {
			ctx.fillStyle = bg_color
			ctx.fillRect(0, 0, atlas_width, atlas_height)
		}

		// Disable image smoothing for pixel art
		ctx.imageSmoothingEnabled = false

		// Draw all sprites
		for (const sprite of packed) {
			if (!sprite.image) {
				continue
			}

			// Get source image dimensions (original, before rotation)
			const src_width = sprite.original_width || sprite.image.width
			const src_height = sprite.original_height || sprite.image.height

			if (sprite.rotated) {
				// Handle rotated sprites - rotate 90° clockwise
				ctx.save()
				ctx.translate(sprite.x + sprite.width, sprite.y)
				ctx.rotate(Math.PI / 2)
				// Draw using original dimensions as source
				ctx.drawImage(sprite.image, 0, 0, src_width, src_height)
				ctx.restore()
			} else {
				ctx.drawImage(sprite.image, sprite.x, sprite.y, src_width, src_height)
			}
		}

		// Convert to blob
		let mime_type = "image/png"
		let quality = undefined

		if (format === "webp") {
			mime_type = "image/webp"
			quality = 0.9
		} else if (format === "jpg" || format === "jpeg") {
			mime_type = "image/jpeg"
			quality = 0.9
		}

		return new Promise((resolve, reject) => {
			canvas.toBlob(
				(blob) => {
					if (blob) {
						resolve(blob)
					} else {
						reject(new Error("Failed to create image blob"))
					}
				},
				mime_type,
				quality
			)
		})
	}

	/**
	 * Export atlas data in the selected format
	 */
	export_data() {
		const packed = state.get("packed_sprites") || []
		const assets = state.get("assets") || []
		const format = state.get("output.data_format") || "json"
		const atlas_width = state.get("atlas.width") || 512
		const atlas_height = state.get("atlas.height") || 512

		if (packed.length === 0) {
			throw new Error("No sprites to export")
		}

		// Build asset lookup for original dimensions
		const asset_map = new Map()

		for (const asset of assets) {
			asset_map.set(asset.id, asset)
		}

		switch (format) {
			case "unity":
				return this.format_unity(packed, asset_map, atlas_width, atlas_height)

			case "texturepacker":
				return this.format_texturepacker(packed, asset_map, atlas_width, atlas_height)

			case "json":
			default:
				return this.format_json(packed, asset_map, atlas_width, atlas_height)
		}
	}

	/**
	 * Generic JSON format
	 */
	format_json(packed, asset_map, atlas_width, atlas_height) {
		const frames = {}

		for (const sprite of packed) {
			const asset = asset_map.get(sprite.id)
			const name = asset?.name || `sprite_${sprite.id}`

			frames[name] = {
				frame: {
					x: sprite.x,
					y: sprite.y,
					w: sprite.width,
					h: sprite.height
				},
				rotated: sprite.rotated || false,
				trimmed: false,
				spriteSourceSize: {
					x: 0,
					y: 0,
					w: sprite.width,
					h: sprite.height
				},
				sourceSize: {
					w: asset?.width || sprite.width,
					h: asset?.height || sprite.height
				}
			}
		}

		const data = {
			frames: frames,
			meta: {
				app: "Sprite Atlas Tool",
				version: "1.0",
				format: state.get("output.image_format") || "png",
				size: {
					w: atlas_width,
					h: atlas_height
				},
				scale: 1
			}
		}

		return JSON.stringify(data, null, 2)
	}

	/**
	 * Unity sprite sheet format
	 */
	format_unity(packed, asset_map, atlas_width, atlas_height) {
		const sprites = []

		for (const sprite of packed) {
			const asset = asset_map.get(sprite.id)
			const name = asset?.name || `sprite_${sprite.id}`

			// Unity uses bottom-left origin, so flip Y
			const y = atlas_height - sprite.y - sprite.height

			sprites.push({
				name: name,
				rect: {
					x: sprite.x,
					y: y,
					width: sprite.width,
					height: sprite.height
				},
				pivot: {
					x: 0.5,
					y: 0.5
				},
				border: {
					x: 0,
					y: 0,
					z: 0,
					w: 0
				}
			})
		}

		const data = {
			textureWidth: atlas_width,
			textureHeight: atlas_height,
			sprites: sprites
		}

		return JSON.stringify(data, null, 2)
	}

	/**
	 * TexturePacker JSON Hash format
	 */
	format_texturepacker(packed, asset_map, atlas_width, atlas_height) {
		const frames = {}

		for (const sprite of packed) {
			const asset = asset_map.get(sprite.id)
			const name = asset?.original_name || asset?.name || `sprite_${sprite.id}`

			frames[name] = {
				frame: {
					x: sprite.x,
					y: sprite.y,
					w: sprite.width,
					h: sprite.height
				},
				rotated: sprite.rotated || false,
				trimmed: false,
				spriteSourceSize: {
					x: 0,
					y: 0,
					w: sprite.width,
					h: sprite.height
				},
				sourceSize: {
					w: asset?.width || sprite.width,
					h: asset?.height || sprite.height
				},
				pivot: {
					x: 0.5,
					y: 0.5
				}
			}
		}

		const data = {
			frames: frames,
			meta: {
				app: "https://www.codeandweb.com/texturepacker",
				version: "1.0",
				image: "atlas.png",
				format: "RGBA8888",
				size: {
					w: atlas_width,
					h: atlas_height
				},
				scale: "1",
				smartupdate: ""
			}
		}

		return JSON.stringify(data, null, 2)
	}

	/**
	 * Download a blob as a file
	 */
	download_blob(blob, filename) {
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
	 * Download text as a file
	 */
	download_text(text, filename) {
		const blob = new Blob([text], { type: "application/json" })
		this.download_blob(blob, filename)
	}
}
