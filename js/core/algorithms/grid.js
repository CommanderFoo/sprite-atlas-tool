/**
 * Grid Packing Algorithm
 * Packs sprites into a strict row/column layout
 */

export class Grid_Packer {
	constructor() {
		this.bin_width = 0
		this.bin_height = 0
	}

	/**
	 * Pack rectangles into a grid
	 */
	pack(rects, bin_width, bin_height, allow_rotation = false, heuristic = "BSSF", grid_columns = 0) {
		if (!rects || rects.length === 0) {
			return []
		}

		this.bin_width = bin_width
		this.bin_height = bin_height

		const result = []

		// Calculate global cell size (largest sprite + padding)
		let max_w = 0
		let max_h = 0

		for (const rect of rects) {
			max_w = Math.max(max_w, rect.width)
			max_h = Math.max(max_h, rect.height)
		}

		// Calculate columns: use manual setting if provided, otherwise auto-calculate based on bin width
		const cols = grid_columns > 0 ? grid_columns : Math.max(1, Math.floor(bin_width / max_w))

		let current_col = 0
		let current_row = 0

		for (const rect of rects) {
			const x = current_col * max_w
			const y = current_row * max_h

			// Check if we exceed bin width or height
			if (x + rect.width > bin_width || y + rect.height > bin_height) {
				// In iterative packing mode, if an item doesn't fit, we stop and return what we have
				// This allows the packer to know if EVERYTHING fit or not.
				break
			}

			result.push({
				id: rect.id,
				x: x,
				y: y,
				width: rect.width,
				height: rect.height,
				original_width: rect.original_width,
				original_height: rect.original_height,
				image: rect.image,
				rotated: false // Grid packing usually doesn't rotate
			})

			current_col++

			if (current_col >= cols) {
				current_col = 0
				current_row++
			}
		}

		return result
	}
}
