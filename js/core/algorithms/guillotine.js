/**
 * Guillotine Bin Packing Algorithm
 * Splits free rectangles using guillotine cuts
 */

export class Guillotine_Packer {
	constructor() {
		this.bin_width = 0
		this.bin_height = 0
		this.free_rects = []
	}

	/**
	 * Pack rectangles using guillotine algorithm
	 */
	pack(rects, bin_width, bin_height, allow_rotation = false) {
		this.bin_width = bin_width
		this.bin_height = bin_height
		this.free_rects = [{ x: 0, y: 0, width: bin_width, height: bin_height }]

		const result = []

		// Process rects in user's order (no sorting)
		for (const rect of rects) {
			const placement = this.find_best_placement(rect, allow_rotation)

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

				// Split the free rectangle
				this.split_free_rect(placement.free_rect_index, {
					x: placement.x,
					y: placement.y,
					width: placement.rotated ? rect.height : rect.width,
					height: placement.rotated ? rect.width : rect.height
				})
			}
		}

		return result
	}

	/**
	 * Find the best placement for a rectangle
	 */
	find_best_placement(rect, allow_rotation) {
		let best = null
		let best_score = Infinity
		let best_index = -1

		for (let i = 0; i < this.free_rects.length; i++) {
			const free_rect = this.free_rects[i]

			// Try normal orientation
			if (rect.width <= free_rect.width && rect.height <= free_rect.height) {
				const score = free_rect.width * free_rect.height - rect.width * rect.height

				if (score < best_score) {
					best = {
						x: free_rect.x,
						y: free_rect.y,
						rotated: false,
						free_rect_index: i
					}
					best_score = score
					best_index = i
				}
			}

			// Try rotated orientation
			if (allow_rotation && rect.height <= free_rect.width && rect.width <= free_rect.height) {
				const score = free_rect.width * free_rect.height - rect.width * rect.height

				if (score < best_score) {
					best = {
						x: free_rect.x,
						y: free_rect.y,
						rotated: true,
						free_rect_index: i
					}
					best_score = score
					best_index = i
				}
			}
		}

		return best
	}

	/**
	 * Split a free rectangle after placing a rect in it
	 * Uses guillotine split (horizontal or vertical cut)
	 */
	split_free_rect(index, placed) {
		const free_rect = this.free_rects[index]

		// Remove the used free rect
		this.free_rects.splice(index, 1)

		// Calculate remaining space
		const right_width = free_rect.width - placed.width
		const bottom_height = free_rect.height - placed.height

		// Choose split direction based on which dimension has more leftover
		if (right_width > bottom_height) {
			// Horizontal split - right rect gets full height
			if (right_width > 0) {
				this.free_rects.push({
					x: free_rect.x + placed.width,
					y: free_rect.y,
					width: right_width,
					height: free_rect.height
				})
			}

			if (bottom_height > 0) {
				this.free_rects.push({
					x: free_rect.x,
					y: free_rect.y + placed.height,
					width: placed.width,
					height: bottom_height
				})
			}
		} else {
			// Vertical split - bottom rect gets full width
			if (bottom_height > 0) {
				this.free_rects.push({
					x: free_rect.x,
					y: free_rect.y + placed.height,
					width: free_rect.width,
					height: bottom_height
				})
			}

			if (right_width > 0) {
				this.free_rects.push({
					x: free_rect.x + placed.width,
					y: free_rect.y,
					width: right_width,
					height: placed.height
				})
			}
		}
	}
}
