/**
 * Skyline Bin Packing Algorithm
 * Maintains a "skyline" of current height levels to find efficient placements.
 * Good balance between speed and density.
 */

export class Skyline_Packer {
	constructor() {
		this.bin_width = 0
		this.bin_height = 0
		this.skyline = [] // Array of {x, y, width} nodes
	}

	/**
	 * Pack rectangles into the bin
	 */
	pack(rects, bin_width, bin_height, allow_rotation = false) {
		this.bin_width = bin_width
		this.bin_height = bin_height

		// Initial skyline is just one flat line at y=0
		this.skyline = [{ x: 0, y: 0, width: bin_width }]

		const result = []

		for (const rect of rects) {
			const placement = this.find_best_position(rect, allow_rotation)

			if (!placement) {
				continue
			}

			const placed = {
				id: rect.id,
				x: placement.x,
				y: placement.y,
				width: placement.rotated ? rect.height : rect.width,
				height: placement.rotated ? rect.width : rect.height,
				original_width: rect.original_width,
				original_height: rect.original_height,
				image: rect.image,
				rotated: placement.rotated
			}

			result.push(placed)

			// Update skyline
			this.add_skyline_node(placed.x, placed.y + placed.height, placed.width)
		}

		return result
	}

	/**
	 * Find the best position for a rectangle
	 * Minimizes y-level first, then x-position
	 */
	find_best_position(rect, allow_rotation) {
		let best_y = Infinity
		let best_x = Infinity
		let best_index = -1
		let best_rotated = false

		// Try normal
		const normal_pos = this.find_skyline_position(rect.width, rect.height)
		if (normal_pos) {
			best_y = normal_pos.y
			best_x = normal_pos.x
			best_index = normal_pos.index
			best_rotated = false
		}

		// Try rotated
		if (allow_rotation && rect.width !== rect.height) {
			const rotated_pos = this.find_skyline_position(rect.height, rect.width)
			if (rotated_pos) {
				if (rotated_pos.y < best_y || (rotated_pos.y === best_y && rotated_pos.x < best_x)) {
					best_y = rotated_pos.y
					best_x = rotated_pos.x
					best_index = rotated_pos.index
					best_rotated = true
				}
			}
		}

		if (best_index === -1) {
			return null
		}

		return { x: best_x, y: best_y, rotated: best_rotated }
	}

	/**
	 * Find a valid position in the skyline for a width/height
	 */
	find_skyline_position(width, height) {
		let best_y = Infinity
		let best_x = -1
		let best_index = -1

		for (let i = 0; i < this.skyline.length; i++) {
			const y = this.rect_fits_at(i, width, height)

			if (y !== -1) {
				if (y + height <= this.bin_height) {
					if (y < best_y) {
						best_y = y
						best_x = this.skyline[i].x
						best_index = i
					}
				}
			}
		}

		if (best_index === -1) {
			return null
		}

		return { x: best_x, y: best_y, index: best_index }
	}

	/**
	 * Check if a rectangle fits starting at skyline node i
	 * Returns the final y level it would sit at, or -1 if it doesn't fit
	 */
	rect_fits_at(index, width, height) {
		const x = this.skyline[index].x
		if (x + width > this.bin_width) {
			return -1
		}

		let max_y = 0
		let width_left = width

		for (let i = index; i < this.skyline.length && width_left > 0; i++) {
			max_y = Math.max(max_y, this.skyline[i].y)
			width_left -= this.skyline[i].width
		}

		if (width_left > 0) {
			return -1 // Ran out of skyline
		}

		return max_y
	}

	/**
	 * Add a new node to the skyline and merge redundant nodes
	 */
	add_skyline_node(x, y, width) {
		const new_node = { x, y, width }

		// Insert node
		let inserted = false
		for (let i = 0; i < this.skyline.length; i++) {
			if (x < this.skyline[i].x) {
				this.skyline.splice(i, 0, new_node)
				inserted = true
				break
			} else if (x === this.skyline[i].x) {
				// Overwrite existing node if at same x
				this.skyline[i].y = Math.max(this.skyline[i].y, y)
				inserted = true
				break
			}
		}

		if (!inserted) {
			this.skyline.push(new_node)
		}

		// Refine skyline: adjust widths and merge
		for (let i = 0; i < this.skyline.length; i++) {
			const node = this.skyline[i]
			const next = this.skyline[i + 1]

			if (next) {
				// Current node can only be as wide as the gap to the next node
				if (node.x + node.width > next.x) {
					node.width = next.x - node.x
				}

				// Merge if same y level
				if (node.y === next.y) {
					node.width += next.width
					this.skyline.splice(i + 1, 1)
					i--
				}
			} else {
				// Last node must not exceed bin width
				if (node.x + node.width > this.bin_width) {
					node.width = this.bin_width - node.x
				}
			}

			// Remove nodes with 0 width
			if (node.width <= 0) {
				this.skyline.splice(i, 1)
				i--
			}
		}
	}
}
