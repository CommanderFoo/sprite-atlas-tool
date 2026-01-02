/**
 * Packer
 * Main packing coordinator that runs the selected algorithm
 */

import { state } from "../state.js"
import { Max_Rects_Packer } from "./algorithms/max_rects.js"
import { Shelf_Packer } from "./algorithms/shelf.js"
import { Guillotine_Packer } from "./algorithms/guillotine.js"
import { Grid_Packer } from "./algorithms/grid.js"
import { Skyline_Packer } from "./algorithms/skyline.js"

export class Packer {
	constructor() {
		this.algorithms = {
			maxrects: new Max_Rects_Packer(),
			shelf: new Shelf_Packer(),
			guillotine: new Guillotine_Packer(),
			grid: new Grid_Packer(),
			skyline: new Skyline_Packer()
		}
	}

	/**
	 * Pack assets into the atlas
	 */
	async pack(assets) {
		if (!assets || assets.length === 0) {
			return []
		}

		let atlas_width = state.get("atlas.width") || 512
		let atlas_height = state.get("atlas.height") || 512
		const padding = state.get("packing.padding") || 0
		const algorithm = state.get("packing.algorithm") || "maxrects"
		const allow_rotation = state.get("packing.allow_rotation") || false
		const trim_atlas = state.get("atlas.trim_atlas") || false
		const power_of_two = state.get("atlas.power_of_two") || false
		const square = state.get("atlas.square") || false

		// Prepare rectangles for packing (preserve user's order)
		const rects = assets.map(asset => ({
			id: asset.id,
			width: asset.width + padding * 2,
			height: asset.height + padding * 2,
			image: asset.image,
			original_width: asset.width,
			original_height: asset.height
		}))

		// Get packer - fall back to maxrects if algorithm not found
		const packer = this.algorithms[algorithm] || this.algorithms.maxrects
		const heuristic = state.get("packing.heuristic") || "BSSF"
		const grid_columns = state.get("packing.grid_columns") || 0

		let packed = []

		if (trim_atlas) {
			if (power_of_two) {
				// Iterate through power-of-two sizes
				let current_w = 64
				let current_h = 64
				const max_dim = 8192
				let success = false

				while (!success && (current_w <= max_dim || current_h <= max_dim)) {
					packed = packer.pack(rects, current_w, current_h, allow_rotation, heuristic, grid_columns)

					if (packed.length === rects.length) {
						success = true
						atlas_width = current_w
						atlas_height = current_h
					} else {
						// Grow
						if (square) {
							current_w *= 2
							current_h *= 2
						} else {
							if (current_w <= current_h) {
								current_w *= 2
							} else {
								current_h *= 2
							}
						}
					}
				}
			} else {
				// "Tight" mode - pack into a large space and find bounding box
				const temp_w = 8192
				const temp_h = 8192
				packed = packer.pack(rects, temp_w, temp_h, allow_rotation, heuristic, grid_columns)

				let max_x = 0
				let max_y = 0

				for (const p of packed) {
					max_x = Math.max(max_x, p.x + p.width)
					max_y = Math.max(max_y, p.y + p.height)
				}

				atlas_width = Math.max(64, max_x)
				atlas_height = Math.max(64, max_y)

				if (square) {
					const side = Math.max(atlas_width, atlas_height)
					atlas_width = side
					atlas_height = side
				}
			}

			// Update state with calculated dimensions (silent to avoid repack loop)
			state.set("atlas.width", atlas_width, false)
			state.set("atlas.height", atlas_height, false)
		} else {
			packed = packer.pack(rects, atlas_width, atlas_height, allow_rotation, heuristic, grid_columns)
		}

		// Adjust positions for padding - algorithms handle rotation already
		const result = packed.map(rect => ({
			id: rect.id,
			x: rect.x + padding,
			y: rect.y + padding,
			// Placed dimensions in atlas (algorithm returns these with padding, subtract it)
			width: rect.width - padding * 2,
			height: rect.height - padding * 2,
			// Original source image dimensions for drawing
			original_width: rect.original_width,
			original_height: rect.original_height,
			image: rect.image,
			rotated: rect.rotated || false
		}))

		return result
	}
}
