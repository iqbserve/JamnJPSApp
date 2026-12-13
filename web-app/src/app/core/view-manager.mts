/* Authored by iqbserve.de */

import { WorkView, StandardDialog, ViewClosedNtf, ViewOpenedNtf } from 'core/view-classes.mjs';
import { DlgMessage } from "./view-classes.mjs";

import { WorkbenchInterface } from 'app/workbench.mjs';

class ViewEntry {
	view: WorkView;
	cart: HTMLElement | null = null;

	constructor(view: WorkView) {
		this.view = view;
	}
}

/**
 * <pre>
 * A simple manager for showing views in the app working area.
 * </pre>
 */
export class WorkbenchViewManager {

	#workarea: HTMLElement;
	#registeredViews: Record<string, ViewEntry>;

	#standardDlg: StandardDialog;
	#wbApp: typeof WorkbenchInterface;

	constructor(workareaElem: HTMLElement, wbApp : typeof WorkbenchInterface) {
		this.#workarea = workareaElem;
		this.#registeredViews = {};

		this.#standardDlg = new StandardDialog(document.getElementsByTagName("main")[0]);
		this.#wbApp = wbApp;
	}

	openView(view: WorkView) {
		if (view instanceof WorkView) {
			this.#resolveViewRegistration(view, (viewEntry: ViewEntry) => {
				this.#openViewImpl(viewEntry);
			});
		} else {
			throw new TypeError("WorkView type expected");
		}
	}

	closeView(view: WorkView | string) {
		let viewEntry: ViewEntry;
		if (view instanceof WorkView) {
			viewEntry = this.#registeredViews[view.getViewId()];
		} else {
			viewEntry = this.#registeredViews[view];
		}
		// view is expected to do an internal closing itself 
		// and return true if it was closeabel and did close
		if (viewEntry.view.close()) {
			// then this viewmanager does the visual close
			this.#setViewCartVisible(viewEntry.cart, false);
			this.#wbApp.publish(new ViewClosedNtf());
		}
	}

	#resolveViewRegistration(view: WorkView, cb: (viewEntry: ViewEntry) => void) {
		let viewEntry = this.#registeredViews[view.getViewId()];
		if (viewEntry) {
			cb(viewEntry);
		} else {
			viewEntry = new ViewEntry(view);
			this.#registeredViews[view.getViewId()] = viewEntry;
			view.setViewManager(this);

			//the point where the view element is created and added to the dom 
			view.getViewElement((element) => {
				const viewCart = this.#createViewCartridge(view.getViewId(), element);
				this.#workarea.prepend(viewCart);
				//invoke initialization after view is added to the dom
				view.initialize();
				cb(viewEntry);
			});
		}
	}

	#openViewImpl(viewEntry: ViewEntry) {
		this.#closeAllCloseableViews(viewEntry);
		const wasOpen = viewEntry.view.state.isOpen;
		viewEntry.view.open();
		this.moveView(viewEntry.view, "1");
		this.#setViewCartVisible(viewEntry.cart, true);
		this.#scrollToTop();
		if (!wasOpen) {
			this.#wbApp.publish(new ViewOpenedNtf());
		}
	}

	//the container dom element used by the view manager
	#createViewCartridge(viewId: string, viewElement: HTMLElement) {
		const viewCart = document.createElement("div");
		viewCart.id = "view.cartridge." + viewId;
		viewCart.style.cssText = "visibility: visible; display: block;"
		viewCart.appendChild(viewElement);

		(this.#registeredViews[viewId] as ViewEntry).cart = viewCart;
		return viewCart;
	}

	#setViewCartVisible(viewCart: HTMLElement | null, flag: boolean) {
		if (!viewCart) { return; }
		if (flag) {
			viewCart.style.setProperty("display", "block");
			viewCart.style.setProperty("visibility", "visible");
		} else if (this.#workarea.children.length > 0) {
			viewCart.style.setProperty("display", "none");
		}
	}

	#closeAllCloseableViews(viewEntryToOpen: ViewEntry) {
		for (const key in this.#registeredViews) {
			const viewEntry = this.#registeredViews[key];
			if (viewEntry.cart && viewEntry !== viewEntryToOpen) {
				this.closeView(viewEntry.view);
			}
		}
	}

	#getVisibleChildren() {
		const children: HTMLElement[] = [];
		for (const child of Array.from(this.#workarea.children) as HTMLElement[]) {
			if (child.style.display == "block") {
				children.push(child);
			}
		}
		return children;
	}

	#scrollToTop() {
		this.#workarea.scrollTop = 0;
	}

	stepViewsDown() {
		const children = this.#getVisibleChildren();
		if (children.length > 1) {
			this.#workarea.insertBefore(children.at(-1) as HTMLElement, children[0]);
			this.#scrollToTop();
		}
	}

	stepViewsUp() {
		const children = this.#getVisibleChildren();
		if (children.length > 1) {
			this.#workarea.insertBefore(children[0], null);
			this.#scrollToTop();
		}
	}

	//TODO
	hasCollapseableViews() : boolean {
		const children = this.#getVisibleChildren();
		for (const child of children) {
			const id = child.firstElementChild?.id as string;
			const viewEntry = this.#registeredViews[id];
			if(viewEntry && !viewEntry.view.state.isCollapsed){
				return true;
			}
		}
		return false;
	}

	moveView(view: WorkView, position: string) {
		const elemCount = this.#workarea.children.length;
		const viewCart = this.#registeredViews[view.getViewId()].cart;
		if (!viewCart) { return; }

		if (Number.isNaN(Number.parseInt(position))) {
			let idx: number;
			if (position === "up") {
				idx = Array.prototype.indexOf.call(this.#workarea.children, viewCart) - 1;
			} else if (position === "down") {
				idx = Array.prototype.indexOf.call(this.#workarea.children, viewCart) + 1;
			} else {
				return;
			}
			//always add 1
			//cause position is expected to be a human counter 1...n 
			//NOT array idx 0...n
			position = (idx + 1).toString();
		}

		let pos = Number.parseInt(position);
		pos = pos <= 0 ? 1 : pos;

		if (elemCount > 1) {
			if (pos >= elemCount) {
				viewCart.remove();
				this.#workarea.appendChild(viewCart);
			} else if (pos - 1 >= 0) {
				viewCart.remove();
				this.#workarea.insertBefore(viewCart, this.#workarea.children[pos - 1]);
			}
		}
	}

	promptUserInput(msg: DlgMessage, cb: (value: string) => void) {
		this.#standardDlg.openInput(msg, cb);
	}

	promptConfirmation(msg: DlgMessage, cb: (value: boolean) => void) {
		this.#standardDlg.openConfirmation(msg, cb);
	}
}

