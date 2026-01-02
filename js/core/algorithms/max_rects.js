/**
 * MaxRects Bin Packing Algorithm
 * Implements the MaxRects algorithm with Best Short Side Fit heuristic
 */

export class Max_Rects_Packer {
	constructor() {
		this.bin_width = 0
		this.bin_height = 0
		this.free_rects = []
	}

	/**
	 * Pack rectangles into the bin
	 */
	pack(rects, bin_width, bin_height, allow_rotation = false, heuristic = "BSSF") {
		this.bin_width = bin_width
		this.bin_height = bin_height
		this.free_rects = [{ x: 0, y: 0, width: bin_width, height: bin_height }]

		const result = []

		// Process each rectangle in the order provided to respect user reordering
		for (const rect of rects) {
			const { free_rect, score, rotated } = this.find_best_position(rect, allow_rotation, heuristic)

			// If no position found for this rect, skip it (it doesn't fit)
			if (!free_rect) {
				continue
			}

			// Place rectangle
			const placed = {
				id: rect.id,
				x: free_rect.x,
				y: free_rect.y,
				// Placed dimensions (swapped if rotated)
				width: rotated ? rect.height : rect.width,
				height: rotated ? rect.width : rect.height,
				// Original source dimensions (never swapped)
				original_width: rect.original_width,
				original_height: rect.original_height,
				image: rect.image,
				rotated: rotated
			}

			result.push(placed)

			// Split free rectangles
			this.split_free_rects(placed)
			this.prune_free_rects()
		}

		return result
	}

	/**
	 * Find the best position for a rectangle
	 * Supports BSSF (Short Side Fit), BLSF (Long Side Fit), BAF (Area Fit), and BBLS (Bottom-Left)
	 */
	find_best_position(rect, allow_rotation, heuristic = "BSSF") {
		let best_free_rect = null
		let best_score = Infinity
		let best_score_secondary = Infinity
		let best_rotated = false

		for (const free_rect of this.free_rects) {
			// Try normal orientation
			if (rect.width <= free_rect.width && rect.height <= free_rect.height) {
				const leftover_h = free_rect.width - rect.width
				const leftover_v = free_rect.height - rect.height

				let score = Infinity
				let score_secondary = Infinity

				if (heuristic === "BSSF") {
					score = Math.min(leftover_h, leftover_v)
				} else if (heuristic === "BLSF") {
					score = Math.max(leftover_h, leftover_v)
				} else if (heuristic === "BAF") {
					score = (free_rect.width * free_rect.height) - (rect.width * rect.height)
				} else if (heuristic === "BBLS") {
					score = free_rect.y + rect.height
					score_secondary = free_rect.x
				}

				if (score < best_score || (score === best_score && score_secondary < best_score_secondary)) {
					best_free_rect = free_rect
					best_score = score
					best_score_secondary = score_secondary
					best_rotated = false
				}
			}

			// Try rotated orientation
			if (allow_rotation && rect.height <= free_rect.width && rect.width <= free_rect.height) {
				const leftover_h = free_rect.width - rect.height
				const leftover_v = free_rect.height - rect.width

				let score = Infinity
				let score_secondary = Infinity

				if (heuristic === "BSSF") {
					score = Math.min(leftover_h, leftover_v)
				} else if (heuristic === "BLSF") {
					score = Math.max(leftover_h, leftover_v)
				} else if (heuristic === "BAF") {
					score = (free_rect.width * free_rect.height) - (rect.width * rect.height)
				} else if (heuristic === "BBLS") {
					score = free_rect.y + rect.width
					score_secondary = free_rect.x
				}

				if (score < best_score || (score === best_score && score_secondary < best_score_secondary)) {
					best_free_rect = free_rect
					best_score = score
					best_score_secondary = score_secondary
					best_rotated = true
				}
			}
		}

		return { free_rect: best_free_rect, score: best_score, rotated: best_rotated }
	}

	/**
	 * Split free rectangles after placing a rectangle
	 */
	split_free_rects(placed) {
		const new_free_rects = []

		for (const free_rect of this.free_rects) {
			// Check if placed rect intersects with free rect
			if (!this.intersects(placed, free_rect)) {
				new_free_rects.push(free_rect)
				continue
			}

			// Split the free rect into up to 4 smaller rects

			// Left
			if (placed.x > free_rect.x) {
				new_free_rects.push({
					x: free_rect.x,
					y: free_rect.y,
					width: placed.x - free_rect.x,
					height: free_rect.height
				})
			}

			// Right
			if (placed.x + placed.width < free_rect.x + free_rect.width) {
				new_free_rects.push({
					x: placed.x + placed.width,
					y: free_rect.y,
					width: (free_rect.x + free_rect.width) - (placed.x + placed.width),
					height: free_rect.height
				})
			}

			// Top
			if (placed.y > free_rect.y) {
				new_free_rects.push({
					x: free_rect.x,
					y: free_rect.y,
					width: free_rect.width,
					height: placed.y - free_rect.y
				})
			}

			// Bottom
			if (placed.y + placed.height < free_rect.y + free_rect.height) {
				new_free_rects.push({
					x: free_rect.x,
					y: placed.y + placed.height,
					width: free_rect.width,
					height: (free_rect.y + free_rect.height) - (placed.y + placed.height)
				})
			}
		}

		this.free_rects = new_free_rects
	}

	/**
	 * Remove redundant free rectangles
	 */
	prune_free_rects() {
		const pruned = []

		for (let i = 0; i < this.free_rects.length; i++) {
			const rect_a = this.free_rects[i]
			let is_contained = false

			for (let j = 0; j < this.free_rects.length; j++) {
				if (i === j) {
					continue
				}

				const rect_b = this.free_rects[j]

				if (this.contains(rect_b, rect_a)) {
					is_contained = true
					break
				}
			}

			if (!is_contained) {
				pruned.push(rect_a)
			}
		}

		this.free_rects = pruned
	}

	/**
	 * Check if two rectangles intersect
	 */
	intersects(a, b) {
		return !(
			a.x >= b.x + b.width ||
			a.x + a.width <= b.x ||
			a.y >= b.y + b.height ||
			a.y + a.height <= b.y
		)
	}

	/**
	 * Check if rectangle a contains rectangle b
	 */
	contains(a, b) {
		return (
			b.x >= a.x &&
			b.y >= a.y &&
			b.x + b.width <= a.x + a.width &&
			b.y + b.height <= a.y + a.height
		)
	}
}
