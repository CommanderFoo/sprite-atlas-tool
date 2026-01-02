/**
 * Tooltip Handler
 * Positions data-tooltip tooltips to avoid clipping
 */

export class Tooltip_Handler {
	constructor() {
		this.tooltip = null
		this.init()
	}

	init() {
		// Create tooltip element
		this.tooltip = document.createElement("div")
		this.tooltip.className = "tooltip-popup"
		this.tooltip.style.cssText = `
			position: fixed;
			padding: 10px 14px;
			max-width: 220px;
			font-size: 11px;
			font-weight: normal;
			line-height: 1.5;
			color: #e8e8ea;
			background-color: #252529;
			border: 1px solid #45454c;
			border-radius: 6px;
			box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
			z-index: 999999;
			opacity: 0;
			visibility: hidden;
			transition: opacity 0.15s ease, visibility 0.15s ease;
			pointer-events: none;
			white-space: pre-line;
		`
		document.body.appendChild(this.tooltip)

		// Attach event listeners to all info-icons
		document.addEventListener("mouseover", (e) => this.on_hover(e))
		document.addEventListener("mouseout", (e) => this.on_leave(e))
	}

	on_hover(e) {
		const icon = e.target.closest(".info-icon[data-tooltip]")

		if (!icon) {
			return
		}

		const text = icon.getAttribute("data-tooltip")

		if (!text) {
			return
		}

		this.tooltip.textContent = text

		// Position to the left of the icon
		const rect = icon.getBoundingClientRect()
		const tooltip_width = 220

		// Try positioning to the left
		let left = rect.left - tooltip_width - 10
		let top = rect.top + rect.height / 2

		// If not enough space on left, position above
		if (left < 10) {
			left = rect.left + rect.width / 2 - tooltip_width / 2
			top = rect.top - 10
			this.tooltip.style.transform = "translateY(-100%)"
		} else {
			this.tooltip.style.transform = "translateY(-50%)"
		}

		// Clamp to viewport
		left = Math.max(10, Math.min(window.innerWidth - tooltip_width - 10, left))
		top = Math.max(10, top)

		this.tooltip.style.left = `${left}px`
		this.tooltip.style.top = `${top}px`
		this.tooltip.style.opacity = "1"
		this.tooltip.style.visibility = "visible"
	}

	on_leave(e) {
		const icon = e.target.closest(".info-icon[data-tooltip]")

		if (!icon) {
			return
		}

		// Check if we're moving to the tooltip itself
		if (e.relatedTarget === this.tooltip) {
			return
		}

		this.tooltip.style.opacity = "0"
		this.tooltip.style.visibility = "hidden"
	}
}
