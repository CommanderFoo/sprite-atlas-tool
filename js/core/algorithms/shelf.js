/**
 * Shelf Bin Packing Algorithm
 * Simple row-based packing algorithm
 */

export class Shelf_Packer {
	constructor() {
		this.bin_width = 0
		this.bin_height = 0
		this.shelves = []
	}

	/**
	 * Pack rectangles into the bin using shelf algorithm
	 */
	pack(rects, bin_width, bin_height, allow_rotation = false) {
		this.bin_width = bin_width
		this.bin_height = bin_height
		this.shelves = []

		const result = []

		// Process rects in user's order (no sorting)
		for (const rect of rects) {
			const placement = this.find_shelf_for_rect(rect, allow_rotation)

			if (placement) {
				result.push({
					id: rect.id,
					x: placement.x,
					y: placement.y,
					// Placed dimensions in atlas (swapped if rotated)
					width: placement.rotated ? rect.height : rect.width,
					height: placement.rotated ? rect.width : rect.height,
					// Original source image dimensions (never swapped)
					original_width: rect.original_width,
					original_height: rect.original_height,
					image: rect.image,
					rotated: placement.rotated
				})
			}
		}

		return result
	}

	/**
	 * Find a shelf that can fit the rectangle, or create a new one
	 */
	find_shelf_for_rect(rect, allow_rotation) {
		// Try to fit in existing shelves
		for (const shelf of this.shelves) {
			// Try normal orientation
			if (rect.width <= this.bin_width - shelf.x && rect.height <= shelf.height) {
				const placement = {
					x: shelf.x,
					y: shelf.y,
					rotated: false
				}

				shelf.x += rect.width

				return placement
			}

			// Try rotated orientation
			if (allow_rotation && rect.height <= this.bin_width - shelf.x && rect.width <= shelf.height) {
				const placement = {
					x: shelf.x,
					y: shelf.y,
					rotated: true
				}

				shelf.x += rect.height

				return placement
			}
		}

		// Create new shelf
		const shelf_y = this.shelves.length > 0
			? this.shelves[this.shelves.length - 1].y + this.shelves[this.shelves.length - 1].height
			: 0

		// Check if we have room for a new shelf
		const rect_height = allow_rotation ? Math.min(rect.width, rect.height) : rect.height
		const rect_width = allow_rotation ? Math.max(rect.width, rect.height) : rect.width

		if (shelf_y + rect_height <= this.bin_height && rect_width <= this.bin_width) {
			const use_rotation = allow_rotation && rect.height < rect.width

			const new_shelf = {
				y: shelf_y,
				height: use_rotation ? rect.width : rect.height,
				x: use_rotation ? rect.height : rect.width
			}

			this.shelves.push(new_shelf)

			return {
				x: 0,
				y: shelf_y,
				rotated: use_rotation
			}
		}

		// Doesn't fit
		return null
	}
}
