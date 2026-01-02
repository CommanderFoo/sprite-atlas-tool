/**
 * Canvas View
 * Handles atlas preview canvas with pan/zoom
 */

import { state } from "../state.js"

export class Canvas_View {
	constructor() {
		this.container = document.getElementById("canvas-container")
		this.canvas = document.getElementById("atlas-canvas")
		this.ctx = this.canvas?.getContext("2d")
		this.zoom_value = document.getElementById("zoom-value")
		this.zoom_indicator = document.getElementById("zoom-indicator")
		this.atlas_size_badge = document.getElementById("atlas-size")

		this.zoom = 1
		this.pan_x = 0
		this.pan_y = 0
		this.is_panning = false
		this.last_mouse_x = 0
		this.last_mouse_y = 0

		// Finer zoom steps for smoother zooming
		this.zoom_levels = [
			0.05, 0.1, 0.15, 0.2, 0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9,
			1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16
		]
		this.zoom_indicator_timeout = null

		// Performance: throttle rendering during pan
		this.render_scheduled = false
		this.last_render_time = 0
		this.min_render_interval = 16 // ~60fps

		this.init()
	}

	init() {
		if (!this.canvas || !this.container) {
			return
		}

		// Set up canvas size
		this.resize_canvas()
		window.addEventListener("resize", () => this.resize_canvas())

		// Mouse events
		this.container.addEventListener("wheel", (e) => this.on_wheel(e), { passive: false })
		this.container.addEventListener("mousedown", (e) => this.on_mouse_down(e))
		this.container.addEventListener("mousemove", (e) => this.on_mouse_move(e))
		this.container.addEventListener("mouseup", (e) => this.on_mouse_up(e))
		this.container.addEventListener("mouseleave", (e) => this.on_mouse_leave(e))
		this.container.addEventListener("click", (e) => this.on_click(e))

		// Custom events from Keyboard.js
		window.addEventListener("sprite-atlas:zoom-in", () => this.zoom_in())
		window.addEventListener("sprite-atlas:zoom-out", () => this.zoom_out())
		window.addEventListener("sprite-atlas:zoom-reset", () => this.reset_zoom())
		window.addEventListener("sprite-atlas:fit-to-view", () => this.fit_to_view())

		// Subscribe to state changes
		state.subscribe("atlas.*", () => this.on_atlas_changed())
		state.subscribe("packed_sprites", () => this.render())
		state.subscribe("selected_assets", () => this.render())
		state.subscribe("output.background_color", () => this.render())
		state.subscribe("debug.*", () => this.render())
		state.subscribe("view.*", () => this.render())

		// Initial render
		this.fit_to_view()
		this.on_atlas_changed() // Update size badge
		this.render()
	}

	/**
	 * Resize canvas to fill container
	 */
	resize_canvas() {
		if (!this.canvas || !this.container) {
			return
		}

		const rect = this.container.getBoundingClientRect()
		const dpr = window.devicePixelRatio || 1

		this.canvas.width = rect.width * dpr
		this.canvas.height = rect.height * dpr
		this.canvas.style.width = `${rect.width}px`
		this.canvas.style.height = `${rect.height}px`

		this.ctx?.scale(dpr, dpr)
		this.render()
	}

	/**
	 * Center the atlas in the view
	 */
	center_view() {
		if (!this.container) {
			return
		}

		const rect = this.container.getBoundingClientRect()
		const atlas_width = state.get("atlas.width") || 512
		const atlas_height = state.get("atlas.height") || 512

		this.pan_x = (rect.width - atlas_width * this.zoom) / 2
		this.pan_y = (rect.height - atlas_height * this.zoom) / 2
	}

	/**
	 * Fit atlas to view
	 */
	fit_to_view() {
		if (!this.container) {
			return
		}

		const rect = this.container.getBoundingClientRect()
		const atlas_width = state.get("atlas.width") || 512
		const atlas_height = state.get("atlas.height") || 512

		const padding = 40
		const available_width = rect.width - padding * 2
		const available_height = rect.height - padding * 2

		const scale_x = available_width / atlas_width
		const scale_y = available_height / atlas_height

		this.zoom = Math.min(scale_x, scale_y, 1)
		this.center_view()
		this.update_zoom_display()
		this.render()
	}

	/**
	 * Handle wheel event for zooming
	 */
	on_wheel(e) {
		e.preventDefault()

		const delta = e.deltaY > 0 ? -1 : 1
		const old_zoom = this.zoom

		// Find current zoom level index
		let index = this.zoom_levels.findIndex(z => z >= this.zoom)

		if (index === -1) {
			index = this.zoom_levels.length - 1
		}

		// Move to next/prev level
		index += delta
		index = Math.max(0, Math.min(this.zoom_levels.length - 1, index))

		const new_zoom = this.zoom_levels[index]

		if (new_zoom === old_zoom) {
			return
		}

		// Zoom toward mouse position
		const rect = this.container.getBoundingClientRect()
		const mouse_x = e.clientX - rect.left
		const mouse_y = e.clientY - rect.top

		// Calculate world position under mouse
		const world_x = (mouse_x - this.pan_x) / old_zoom
		const world_y = (mouse_y - this.pan_y) / old_zoom

		this.zoom = new_zoom

		// Adjust pan to keep same world position under mouse
		this.pan_x = mouse_x - world_x * new_zoom
		this.pan_y = mouse_y - world_y * new_zoom

		this.update_zoom_display()
		this.show_zoom_indicator()
		this.render()
	}

	/**
	 * Handle mouse down for panning
	 */
	on_mouse_down(e) {
		if (e.button === 1) {
			// Middle click
			this.is_panning = true
			this.last_mouse_x = e.clientX
			this.last_mouse_y = e.clientY
			this.container.classList.add("panning")
			e.preventDefault()
		}
	}

	/**
	 * Handle mouse move
	 */
	on_mouse_move(e) {
		if (this.is_panning) {
			const dx = e.clientX - this.last_mouse_x
			const dy = e.clientY - this.last_mouse_y

			this.pan_x += dx
			this.pan_y += dy

			this.last_mouse_x = e.clientX
			this.last_mouse_y = e.clientY

			// Throttled render for performance
			this.schedule_render()
		}
	}

	/**
	 * Schedule a render with throttling for performance
	 */
	schedule_render() {
		if (this.render_scheduled) {
			return
		}

		const now = performance.now()
		const elapsed = now - this.last_render_time

		if (elapsed >= this.min_render_interval) {
			this.render_immediate()
		} else {
			this.render_scheduled = true

			requestAnimationFrame(() => {
				this.render_scheduled = false
				this.render_immediate()
			})
		}
	}

	/**
	 * Immediate render without throttling
	 */
	render_immediate() {
		this.last_render_time = performance.now()
		this.render()
	}

	/**
	 * Handle mouse up
	 */
	on_mouse_up(e) {
		if (this.is_panning) {
			this.is_panning = false
			this.container.classList.remove("panning")
		}
	}

	/**
	 * Handle mouse leave
	 */
	on_mouse_leave(e) {
		if (this.is_panning) {
			this.is_panning = false
			this.container.classList.remove("panning")
		}
	}

	/**
	 * Handle click for sprite selection
	 */
	on_click(e) {
		if (this.is_panning) {
			return
		}

		const rect = this.container.getBoundingClientRect()
		const mouse_x = e.clientX - rect.left
		const mouse_y = e.clientY - rect.top

		// Convert to atlas coordinates
		const atlas_x = (mouse_x - this.pan_x) / this.zoom
		const atlas_y = (mouse_y - this.pan_y) / this.zoom

		// Find sprite under cursor
		const packed = state.get("packed_sprites") || []

		for (let i = packed.length - 1; i >= 0; i--) {
			const sprite = packed[i]

			if (
				atlas_x >= sprite.x &&
				atlas_x < sprite.x + sprite.width &&
				atlas_y >= sprite.y &&
				atlas_y < sprite.y + sprite.height
			) {
				state.toggle_selection(sprite.id, e.ctrlKey || e.metaKey)
				return
			}
		}

		// Clicked empty space - clear selection
		if (!e.ctrlKey && !e.metaKey) {
			state.clear_selection()
		}
	}


	/**
	 * Zoom in one level
	 */
	zoom_in() {
		let index = this.zoom_levels.findIndex(z => z > this.zoom)

		if (index === -1) {
			index = this.zoom_levels.length - 1
		}

		this.zoom = this.zoom_levels[index]
		this.center_view()
		this.update_zoom_display()
		this.show_zoom_indicator()
		this.render()
	}

	/**
	 * Zoom out one level
	 */
	zoom_out() {
		let index = this.zoom_levels.findIndex(z => z >= this.zoom) - 1

		if (index < 0) {
			index = 0
		}

		this.zoom = this.zoom_levels[index]
		this.center_view()
		this.update_zoom_display()
		this.show_zoom_indicator()
		this.render()
	}

	/**
	 * Reset zoom to 100%
	 */
	reset_zoom() {
		this.zoom = 1
		this.center_view()
		this.update_zoom_display()
		this.show_zoom_indicator()
		this.render()
	}

	/**
	 * Update zoom percentage display
	 */
	update_zoom_display() {
		const percent = Math.round(this.zoom * 100)

		if (this.zoom_value) {
			this.zoom_value.textContent = `${percent}%`
		}

		if (this.zoom_indicator) {
			this.zoom_indicator.textContent = `${percent}%`
		}
	}

	/**
	 * Show temporary zoom indicator
	 */
	show_zoom_indicator() {
		if (!this.zoom_indicator) {
			return
		}

		this.zoom_indicator.classList.add("visible")

		if (this.zoom_indicator_timeout) {
			clearTimeout(this.zoom_indicator_timeout)
		}

		this.zoom_indicator_timeout = setTimeout(() => {
			this.zoom_indicator.classList.remove("visible")
		}, 800)
	}

	/**
	 * Handle atlas size change
	 */
	on_atlas_changed() {
		const width = state.get("atlas.width") || 512
		const height = state.get("atlas.height") || 512

		if (this.atlas_size_badge) {
			this.atlas_size_badge.textContent = `${width} × ${height}`
		}

		this.render()
	}

	/**
	 * Render the canvas
	 */
	render() {
		if (!this.ctx || !this.canvas) {
			return
		}

		const ctx = this.ctx
		const rect = this.container.getBoundingClientRect()

		// Clear canvas
		ctx.clearRect(0, 0, rect.width, rect.height)

		// Get atlas dimensions
		const atlas_width = state.get("atlas.width") || 512
		const atlas_height = state.get("atlas.height") || 512

		// Save context for transforms
		ctx.save()
		ctx.translate(this.pan_x, this.pan_y)
		ctx.scale(this.zoom, this.zoom)

		// Get background color
		const bg_color = state.get("output.background_color") || "transparent"

		if (bg_color === "transparent") {
			// Draw checkerboard pattern for transparency
			this.draw_checkerboard(ctx, atlas_width, atlas_height)
		} else {
			// Draw solid background color
			ctx.fillStyle = bg_color
			ctx.fillRect(0, 0, atlas_width, atlas_height)
		}

		// Draw packed sprites
		this.draw_sprites(ctx)

		// Draw grid if enabled
		if (state.get("view.show_grid")) {
			this.draw_grid(ctx, atlas_width, atlas_height)
		}

		// Draw atlas border
		ctx.strokeStyle = "#666"
		ctx.lineWidth = 1 / this.zoom
		ctx.strokeRect(0, 0, atlas_width, atlas_height)

		ctx.restore()
	}

	/**
	 * Draw checkerboard pattern
	 */
	draw_checkerboard(ctx, width, height) {
		const size = 16

		// Use a cached pattern for better performance on large atlases
		if (!this.checkerboard_pattern) {
			const pattern_canvas = document.createElement("canvas")
			pattern_canvas.width = size * 2
			pattern_canvas.height = size * 2
			const pattern_ctx = pattern_canvas.getContext("2d")

			pattern_ctx.fillStyle = "#ffffff"
			pattern_ctx.fillRect(0, 0, size * 2, size * 2)

			pattern_ctx.fillStyle = "#e0e0e0"
			pattern_ctx.fillRect(0, 0, size, size)
			pattern_ctx.fillRect(size, size, size, size)

			this.checkerboard_pattern = ctx.createPattern(pattern_canvas, "repeat")
		}

		ctx.fillStyle = this.checkerboard_pattern
		ctx.fillRect(0, 0, width, height)
	}

	/**
	 * Draw packed sprites
	 */
	draw_sprites(ctx) {
		const packed = state.get("packed_sprites") || []
		const selected = state.get("selected_assets") || new Set()

		// Disable image smoothing for pixel art
		ctx.imageSmoothingEnabled = false

		for (const sprite of packed) {
			if (!sprite.image) {
				continue
			}

			// Get source image dimensions
			const src_width = sprite.original_width || sprite.image.width
			const src_height = sprite.original_height || sprite.image.height

			if (sprite.rotated) {
				// Draw rotated sprite - rotate 90° clockwise
				ctx.save()
				ctx.translate(sprite.x + sprite.width, sprite.y)
				ctx.rotate(Math.PI / 2)
				ctx.drawImage(sprite.image, 0, 0, src_width, src_height)
				ctx.restore()
			} else {
				ctx.drawImage(sprite.image, sprite.x, sprite.y, src_width, src_height)
			}

			// Debug overlays
			this.draw_debug_overlays(ctx, sprite)

			// Draw selection highlight
			if (selected.has(sprite.id)) {
				ctx.strokeStyle = "#5a7a9a"
				ctx.lineWidth = 2 / this.zoom
				ctx.strokeRect(sprite.x, sprite.y, sprite.width, sprite.height)

				// Semi-transparent overlay
				ctx.fillStyle = "rgba(90, 122, 154, 0.2)"
				ctx.fillRect(sprite.x, sprite.y, sprite.width, sprite.height)
			}
		}
	}

	/**
	 * Draw debug overlays for a sprite
	 */
	draw_debug_overlays(ctx, sprite) {
		const show_bounds = state.get("debug.show_bounds")
		const show_padding = state.get("debug.show_padding")
		const show_rotation = state.get("debug.show_rotation")
		const padding = state.get("packing.padding") || 0

		if (!show_bounds && !show_padding && !show_rotation) {
			return
		}

		ctx.save()

		// 1. Padding visualization
		if (show_padding && padding > 0) {
			ctx.fillStyle = "rgba(255, 0, 255, 0.2)" // Semi-transparent magenta
			ctx.strokeStyle = "rgba(255, 0, 255, 0.5)"
			ctx.lineWidth = 1 / this.zoom

			// Top padding
			ctx.fillRect(sprite.x - padding, sprite.y - padding, sprite.width + padding * 2, padding)
			// Bottom padding
			ctx.fillRect(sprite.x - padding, sprite.y + sprite.height, sprite.width + padding * 2, padding)
			// Left padding
			ctx.fillRect(sprite.x - padding, sprite.y, padding, sprite.height)
			// Right padding
			ctx.fillRect(sprite.x + sprite.width, sprite.y, padding, sprite.height)
		}

		// 2. Color-coded sprite bounds
		if (show_bounds) {
			const colors = [
				"#ff4d4d", "#4dff4d", "#4d4dff", "#ffff4d", "#ff4dff", "#4dffff",
				"#ff9933", "#99ff33", "#33ff99", "#3399ff", "#9933ff", "#ff3399"
			]
			const color = colors[sprite.id % colors.length]

			ctx.strokeStyle = color
			ctx.lineWidth = 2 / this.zoom
			ctx.setLineDash([])
			ctx.strokeRect(sprite.x, sprite.y, sprite.width, sprite.height)
		}

		// 3. Rotation indicator
		if (show_rotation && sprite.rotated) {
			ctx.fillStyle = "#ffffff"
			ctx.strokeStyle = "#000000"
			ctx.lineWidth = 2 / this.zoom
			ctx.font = `bold ${Math.max(10, 14 / this.zoom)}px Inter, sans-serif`
			ctx.textAlign = "center"
			ctx.textBaseline = "middle"

			const text = "R"
			const box_size = Math.max(16, 20 / this.zoom)
			const x = sprite.x + sprite.width - box_size / 2
			const y = sprite.y + box_size / 2

			// Draw small circle/box for "R"
			ctx.beginPath()
			ctx.arc(x, y, box_size / 2, 0, Math.PI * 2)
			ctx.fill()
			ctx.stroke()

			ctx.fillStyle = "#000000"
			ctx.fillText(text, x, y)
		}

		ctx.restore()
	}

	/**
	 * Draw grid overlay
	 */
	draw_grid(ctx, width, height) {
		const grid_size = 32

		ctx.strokeStyle = "rgba(0, 0, 0, 0.1)"
		ctx.lineWidth = 1 / this.zoom

		ctx.beginPath()

		for (let x = grid_size; x < width; x += grid_size) {
			ctx.moveTo(x, 0)
			ctx.lineTo(x, height)
		}

		for (let y = grid_size; y < height; y += grid_size) {
			ctx.moveTo(0, y)
			ctx.lineTo(width, y)
		}

		ctx.stroke()
	}
}
