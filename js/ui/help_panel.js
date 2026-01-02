/**
 * Help Panel
 * Handles the help modal and documentation
 */

export class Help_Panel {
	constructor() {
		this.modal = document.getElementById("help-modal")
		this.btn_open = document.getElementById("btn-help")
		this.btn_close = document.getElementById("btn-close-help")
		this.btn_github = document.getElementById("btn-github")

		this.init()
	}

	init() {
		if (!this.modal || !this.btn_open || !this.btn_close) {
			return
		}

		// Open modal
		this.btn_open.addEventListener("click", () => this.open())

		// Close modal
		this.btn_close.addEventListener("click", () => this.close())

		// Close on backdrop click
		this.modal.addEventListener("click", (e) => {
			if (e.target === this.modal) {
				this.close()
			}
		})

		// Close on Escape key
		document.addEventListener("keydown", (e) => {
			if (e.key === "Escape" && this.modal.classList.contains("open")) {
				this.close()
			}
		})

		// GitHub link
		if (this.btn_github) {
			this.btn_github.addEventListener("click", () => {
				window.open("https://github.com/CommanderFoo/sprite-atlas-tool", "_blank")
			})
		}
	}

	open() {
		this.modal.classList.add("open")
		document.body.style.overflow = "hidden" // Prevent scrolling background
	}

	close() {
		this.modal.classList.remove("open")
		document.body.style.overflow = ""
	}
}
