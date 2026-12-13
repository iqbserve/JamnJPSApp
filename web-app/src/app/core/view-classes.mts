/* Authored by iqbserve.de */

import { Logger } from 'core/logging.mjs';
import { typeUtil, fileUtil } from 'core/tools.mjs';
import { DataFile, ViewSource } from 'core/data-classes.mjs';
import * as Icons from 'core/icons.mjs';
import { Notification } from 'core/notification.mjs';

import { WorkbenchInterface as WbApp } from 'app/workbench.mjs';

import { dolem, setVisibility, setDisplay, createDomElementFrom, onClicked, onDblClicked, collectUIElementsFrom, newUId, querySelect, queryName, UIDefaults } from 'app/core/uitools.mjs';
import { ActionIcon, TextfieldComp, ViewTitlebar } from 'core/uicomponents.mjs';
import { WorkbenchViewManager } from 'core/view-manager.mjs';

/* Types */
import type { SimpleProperties, TableCellElement, ValueComp } from 'types/commons';

/**
 * Object that provides the basic states of a view instance.
 */
class ViewState {
	#isInitialized = false
	isRunning = false
	isOpen = false
	isPinned = false
	isCollapsed = false

	runInitialization(cb: () => void) {
		if (this.#isInitialized) {
			return;
		}
		cb();
		this.#isInitialized = true;
	}

	isInitialized() {
		return this.#isInitialized;
	}
}

/**
 * The basic view class. 
 */
export class AbstractView {
	//support for dynamic properties on this
	[key: string]: unknown;

	//unique view id
	#viewId = "";
	viewSource = new ViewSource("");
	viewElement!: HTMLElement;

	state = new ViewState();

	constructor(viewId: string) {
		this.#viewId = viewId || newUId("view:");
	}

	getViewId(): string {
		return this.#viewId;
	}

	/**
	 * structural method
	 * default - viewSrc is expected to contain the basic view html
	 * but could also fetch the html from any other source
	 */
	getViewHtml(viewSrc: ViewSource, cb: (html: string | null) => void) {
		cb(viewSrc.getHtml());
	}

	/**
	 * Get and/or lazy create this view's decupled/UNconnected basic view dom element.
	 */
	getViewElement(cb: (elem: HTMLElement) => void) {
		if (!this.viewElement) {
			this.getViewHtml(this.viewSource, (html) => {
				if (html) {
					html = this.reworkHtml(html);
					this.viewElement = createDomElementFrom(html);
					this.viewElement.setAttribute("id", this.getViewId());
				} else {
					throw new Error("No HTML provided in call to [view.getViewElement].");
				}
				cb(this.viewElement);
			});
		} else {
			cb(this.viewElement);
		}
	}

	/**
	 * initialize this view instance
	 * by default called from the view manager after the view element is created and added to the dom
	 * this is also the place to create the view's concrete ui and to set up the view's data, event handlers and so on
	 */
	initialize() {
		//to be overwritten - called from the view manager 
		//intended to use
		//this.state.runInitialization(() => { ... });
	}

	/**
	 * Rework the HTML before it is used to create the view element.
	 */
	reworkHtml(html: string) {
		//to be overwritten
		return html;
	}

	querySelect(selector: string, required = true) {
		return querySelect(this.viewElement, selector, required);
	}

	queryName(name: string, required = true) {
		return queryName(this.viewElement, name, required);
	}

	setVisible(flag: boolean) {
		setVisibility(this.viewElement, flag);
	}
}



/**
 * Work View base class.
 */
export class WorkView extends AbstractView {
	viewManager: WorkbenchViewManager | null = null;

	viewBody!: HTMLElement;
	viewWorkarea!: HTMLElement;
	sidePanel?: WorkViewSidepanel;
	bodyInitialDisplay!: string;
	disableOverlay = new ViewDisableOverlay("Just a moment please ...");

	viewHeader!: HTMLElement;
	titlebar!: ViewTitlebar;
	viewMenu!: ViewMenu;
	progressBar!: ViewProgressBar;

	constructor(viewId: string) {
		super(viewId);
		this.viewSource.setHtml(this.getHtmlTemplate());
	}

	/**
	 * called from the view manager
	 */
	setViewManager(viewManager: WorkbenchViewManager) {
		if(this.viewManager){return}; //prevent resetting
		this.viewManager = viewManager;
	}

	getHtmlTemplate() {
		const template = `
			<div class="work-view" style="visibility: hidden;">
				<div data-elem="viewHeader" class="work-view-header">
					<span style="flex: 1 1 0;"></span>
					<view-titlebar data-elem="titlebar"></view-titlebar>
					<span style="flex: 1 1 0; display: flex; align-items: flex-end;">
						<div data-elem="progressbar" class="wkv-header-progressbar">
							<div class="header-progress-value"></div>
						</div>		
					</span>
					<div data-elem="viewMenu" class="wkv-header-menu"></div>
				</div>
				<div data-elem="viewBody" class="work-view-body">
					<!-- the main working area -->
					<div data-elem="viewWorkarea" class="work-view-workarea flex-one"></div>
					<div data-elem="view-sidepanel-splitter" class="splitter vsplit wkv-sidepanel-splitter"></div>
					<div data-elem="view-sidepanel" class="work-view-sidepanel"></div>
				</div>
			</div>`;
		return template;
	}

	/**
	 * Basic work view initialization
	 * intended to be called as super.initialize() from the derived view class
	 */
	initialize() {

		this.viewHeader = this.queryName("viewHeader");
		this.viewBody = this.queryName("viewBody");
		this.viewWorkarea = this.queryName("viewWorkarea");

		this.bodyInitialDisplay = this.viewBody.style.display;
		this.viewBody.append(this.disableOverlay.overlayElem);

		this.titlebar = this.queryName("titlebar") as ViewTitlebar;
		this.progressBar = new ViewProgressBar(this.queryName("progressbar"));
		this.viewMenu = new ViewMenu(this.queryName("viewMenu"));

		this.titlebar
			.addIconLeft({ alias: "menu.icon", title: "View Menu" }, Icons.dotmenu(), (evt) => {
				if (!this.state.isCollapsed) {
					this.viewMenu.toggleVisibility(evt);
				}
			})
			.addIconRight({ alias: "close.icon", title: "Close view" }, Icons.close(), (evt) => {
				this.viewManager?.closeView(this);
			})
			.addIconRight({ alias: "pin.icon", title: "Pin to keep view" }, Icons.pin(), (evt) => {
				this.togglePinned();
			})
			.addIconRight({ alias: "collapse.icon", title: "Collapse view" }, Icons.collapse(), (evt) => {
				this.toggleCollapsed();
			});

		this.viewMenu
			.addItem("Close", () => {
				this.viewManager?.closeView(this);
			}, { separator: "bottom" })
			.addItem("Move up", () => {
				this.viewManager?.moveView(this, "up");
			})
			.addItem("Move down", () => {
				this.viewManager?.moveView(this, "down");
			})
			.addItem("Move to ...", () => {
				this.viewManager?.promptUserInput(new DlgMessage("Please enter your desired position number:").setData("1"),
					(value) => value ? this.viewManager?.moveView(this, value) : null
				);
			});

		WbApp.subscribeForNotification(CollapseViewsNtf, msg => {
			this.toggleCollapsed(msg.wantCollapsing());
		});
	}

	open(): void {
		this.state.isOpen = true;
		if (this.state.isCollapsed) {
			this.toggleCollapsed(false);
		}
	}

	close(): boolean {
		if (this.state.isOpen && this.isCloseable()) {
			this.state.isOpen = false;
			this.viewMenu.close();
			return true;
		}
		return false;
	}

	isCloseable(): boolean {
		return !(this.state.isRunning || this.state.isPinned);
	}

	setRunning(flag: boolean) {
		this.state.isRunning = flag;
		this.progressBar.showWorking(flag);
	}

	setDisabled(flag: boolean) {
		if (this.disableOverlay) {
			this.disableOverlay.setVisible(flag);
		}
	}

	setTitle(text: string) {
		this.titlebar.setTitleText(text);
	}

	installSidePanel(sidePanelViewElem?: HTMLElement): WorkViewSidepanel {
		this.sidePanel = new WorkViewSidepanel(this.viewWorkarea,
			this.queryName("view-sidepanel-splitter"),
			this.queryName("view-sidepanel"));

		if (sidePanelViewElem) {
			this.sidePanel.setViewElement(sidePanelViewElem);
		}

		this.titlebar.addIconRight({ alias: "sidepanel.icon", title: "Show/Hide Sidepanel" }, Icons.wkvSidePanel(), () => {
			this.toggleSidePanel();
		});

		return this.sidePanel;
	}

	toggleSidePanel(): void {
		this.sidePanel?.toggle();

		this.titlebar.getIcon("sidepanel.icon")?.switch({
			flag: this.sidePanel?.isOpen(), cb: (icon, flag) => {
				icon.title = flag ? "Hide Sidepanel" : "Show Sidepanel";
			}
		});
	}

	togglePinned(): void {
		this.state.isPinned = !this.state.isPinned;

		this.titlebar.getIcon("pin.icon").switch({
			flag: this.state.isPinned, cb: (icon, flag) => {
				icon.title = flag ? "Unpin view" : "Pin to keep view";
				this.titlebar.getIcon("close.icon")?.setEnabled(!flag);
			}
		});
	}

	toggleCollapsed(flag?: boolean): void {
		if (flag !== undefined) {
			if (this.state.isCollapsed == flag) {
				return;
			}
			this.state.isCollapsed = flag;
		} else {
			this.state.isCollapsed = !this.state.isCollapsed;
		}
		this.viewHeader.classList.toggle("work-view-collapsed-header");

		this.titlebar.getIcon("collapse.icon")?.switch({
			flag: this.state.isCollapsed, cb: (icon, flag) => {
				const displayVal = flag ? "none" : this.bodyInitialDisplay;

				icon.title = flag ? "Expand view" : "Collapse  view";
				this.titlebar.setIconEnabled("menu.icon", !flag);
				this.titlebar.setIconEnabled("sidepanel.icon", !flag);
				setDisplay(this.viewBody, displayVal);
			}
		});

		WbApp.publish(new ViewCollapsedNtf(this.state.isCollapsed));
	}

	copyToClipboard(text: string) {
		navigator.clipboard.writeText(text);
	}

	saveToFile(fileName: string, text: string) {
		fileUtil.saveToFileClassic(fileName, text);
	}
}

/**
 */
export class WorkViewSidepanel {
	splitHandler: SplitBarHandler;
	splitterElem: HTMLElement;
	sidePanelElem: HTMLElement;
	workareaElem: HTMLElement;
	viewElement?: HTMLElement;

	constructor(workareaElem: HTMLElement, splitter: HTMLElement, sidePanelElem: HTMLElement) {
		this.workareaElem = workareaElem;
		this.splitterElem = splitter;
		this.sidePanelElem = sidePanelElem;

		this.splitHandler = new SplitBarHandler(splitter)
			.setCompBefore(workareaElem)
			.setCompAfter(sidePanelElem)
			.build();
		this.setWidth("100px");
	}

	#isClosed() {
		const val = this.splitterElem.style.display;
		return (!val || val == "none");
	}

	isOpen() {
		return !this.#isClosed();
	}

	toggle() {
		if (this.#isClosed()) {
			this.open();
		} else {
			this.close();
		}
		return this;
	}

	open() {
		setDisplay(this.splitterElem, true);
		setDisplay(this.sidePanelElem, true);
		return this;
	}

	close() {
		setDisplay(this.splitterElem, false);
		setDisplay(this.sidePanelElem, false);
		return this;
	}

	setViewElement(viewElem: HTMLElement) {
		if (viewElem) {
			if (this.viewElement) {
				this.viewElement.remove();
			}
			this.viewElement = viewElem;
			this.sidePanelElem.append(this.viewElement);
		}
		return this;
	}

	setWidth(width: string) {
		this.sidePanelElem.style.width = width;
		return this;
	}
}

/**
 */
export class ViewMenu {

	#menuElem: HTMLElement;
	#toggleEvent: Event | null = null;

	constructor(menuElem: HTMLElement) {
		this.#menuElem = menuElem;

		window.addEventListener("click", (evt) => {
			this.#onAnyCloseTriggerEvent(evt)
		});
		window.addEventListener("mousedown", (evt) => {
			const elem = evt.target as HTMLElement;
			if (elem.classList.contains("splitter")) {
				this.#onAnyCloseTriggerEvent(evt)
			}
		}); // splitter
		window.addEventListener("scroll", (evt) => {
			this.#onAnyCloseTriggerEvent(evt)
		}, true); //true is necessary

		this.close();
	}

	#onAnyCloseTriggerEvent(evt: Event) {
		if (this.#toggleEvent !== evt) {
			this.close();
		}
	}

	#positionMenu(evt: Event) {
		// wkv-header-menu::before left side nose not displayed by default
		const noseStyle = false;
		const trigger = evt.currentTarget as HTMLElement;
		const rect = trigger.getBoundingClientRect();
		if (noseStyle) {
			this.#menuElem.style.top = `${window.scrollY + rect.top - 10}px`;
			this.#menuElem.style.left = `${window.scrollX + rect.right + 10}px`;
		} else {
			this.#menuElem.style.top = `${window.scrollY + rect.top + 15}px`;
			this.#menuElem.style.left = `${window.scrollX + rect.right - 30}px`;
		}
	}

	#setTriggerAccent(flag: boolean) {
		if (!this.#toggleEvent) return;
		(this.#toggleEvent?.target as HTMLElement).style.borderColor = flag ? "var(--wkv-header-menu-trigger-accent)" : "";
	}

	toggleVisibility(evt: Event | null = null) {
		if (this.hasItems()) {
			this.#toggleEvent = evt;
			if (evt) { this.#positionMenu(evt); }
			const flag = this.#menuElem.style.display === "none";
			setDisplay(this.#menuElem, flag);
			this.#setTriggerAccent(flag);
		}
	}

	close() {
		setDisplay(this.#menuElem, false);
		this.#setTriggerAccent(false);
	}

	hasItems() {
		return this.#menuElem?.children.length > 0;
	}

	addItem(text: string, cb: (evt: Event) => void, props: SimpleProperties & { separator?: string, pos?: InsertPosition } = {}) {
		const item = document.createElement("a");
		item.href = "view: " + text;
		item.innerHTML = text;

		onClicked(item, (evt) => {
			//cause <a> links are used as menu items 
			//their default behavior must be suppressed
			evt.preventDefault();
			cb(evt);
		});

		if (props?.separator) {
			const clazz = props.separator === "top" ? "menu-separator-top" : "menu-separator-bottom";
			item.classList.add(clazz);
		}

		if (props?.pos) {
			this.#menuElem.insertAdjacentElement(props.pos, item);
		} else {
			this.#menuElem.appendChild(item);
		}
		return this;
	}
}

/**
 */
export class ViewDisableOverlay {
	overlayElem: HTMLElement;
	textElem: HTMLElement;
	cursor = "wait";
	workingText = "";
	textOutput: (textElem: HTMLElement, text: string) => void;

	constructor(workingText: string = "") {
		this.overlayElem = createDomElementFrom(`
			<div class="work-view-disable-overlay">
				<span></span>
			</div>
		`);
		this.textElem = this.overlayElem.firstElementChild as HTMLElement;
		this.workingText = workingText;
		this.textOutput = (textElem: HTMLElement, text: string) => {
			textElem.innerText = text;
		};
	}

	setVisible(flag: boolean) {
		this.overlayElem.style.display = flag ? "flex" : "none";
		this.overlayElem.style.cursor = flag ? this.cursor : "default";
		if (this.textOutput) {
			this.textOutput(this.textElem, this.workingText);
		}
	}
}

/**
 */
export class ViewProgressBar {
	#progressBar: HTMLElement;
	#value: HTMLElement;

	constructor(progressBarElem: HTMLElement) {
		this.#progressBar = progressBarElem;
		this.#value = this.#progressBar.firstElementChild as HTMLElement;
	}

	showWorking(flag: boolean) {
		const clazz = UIDefaults.classes.progress_showWorking();
		this.#value.classList.toggle(clazz, flag);
		if (!flag && this.#value.classList.contains(clazz)) {
			Logger.warn("showWorking flag mismatch");
		}
	}
}

/**
 * Common View Dialog 
 */
export class ViewDialog extends AbstractView {

	static default = { clazzes: [], attribProps: {}, styleProps: { "margin-top": "150px" } };

	parentElem!: HTMLElement;

	#dialogElem!: HTMLDialogElement;
	#dragHandler?: DialogDragHandler;
	#resizeHandler?: DialogResizeHandler;

	#lastPosition?: DOMRect;

	content!: HTMLElement;
	header!: HTMLElement;
	logoIcon!: HTMLElement;
	title!: HTMLElement;
	iconbar!: HTMLElement;
	closeIcon!: HTMLElement;
	viewArea!: HTMLElement;
	commandArea!: HTMLElement;
	resizeThumb!: HTMLElement;
	progressBar!: HTMLElement;
	disableOverlay!: HTMLElement;

	listener: Array<(dlg: ViewDialog) => void> = [];

	constructor() {
		super("");
	}

	getHtmlTemplate() {
		const template = `
			<div data-elem="content" class="view-dialog-cartridge">
				<div class="view-dialog-head-area">
					<div data-elem="header" class="view-dialog-header">
						<span data-elem="logoIcon" class="dlg-logo-icon"></span>
						<span data-elem="title" class="dlg-title"></span>
						<span data-elem="iconbar" class="wkv-rowcomp dlg-header-iconbar"></span>
						<a-icon data-elem="closeIcon" title="Close" iconname=${Icons.close()} class="dlg-header-action-icon dlg-close-icon"></a-icon>
					</div>
					<div data-elem="progressBar" class="view-dialog-progressbar">
						<div class="header-progress-value"></div>
					</div>
				</div>
				<div data-elem="viewArea" class="view-dialog-content-area"></div>
				<div data-elem="commandArea" class="view-dialog-command-area"></div>
				<div data-elem="resizeThumb" class="view-dialog-resize-thumb"></div>
				<div data-elem="disableOverlay" class="view-dialog-disable-overlay"></div>
			</div>
		`;
		return template;
	}

	createDialogElement(parent: HTMLElement | null = null) {
		if (parent) { this.parentElem = parent; }

		this.#dialogElem = document.createElement("dialog");
		this.#dialogElem.className = "view-dialog";
		this.#dialogElem.style.setProperty("margin-top", ViewDialog.default.styleProps["margin-top"]);
		this.parentElem.append(this.#dialogElem);
		this.initListener();
	}

	initListener() {
		this.#dialogElem.addEventListener('toggle', () => {
			this.listener.forEach((cb) => { cb(this) })
		});
	}

	/**
	 * the dialog standard layout
	 */
	createDefaultContentContainer() {

		dolem(this.dialog()).addHtml(this.getHtmlTemplate());

		collectUIElementsFrom(this.dialog(), (key, elem) => {
			if (this.hasOwnProperty(key)) {
				this[key] = elem;
			}
		});

		this.viewElement = this.content;

		onClicked(this.closeIcon, () => { this.close(); });
	}

	initDragging() {
		this.#dragHandler = new DialogDragHandler(this, this.header);
		this.#dragHandler.setTriggerFilter((evt: Event) => {
			return (evt.target as HTMLElement).classList.contains("dlg-header-action-icon");
		});
		this.dialog().classList.add("draggable-dialog");
		this.#dragHandler.enabled = true;
	}

	initResizing() {
		this.#resizeHandler = new DialogResizeHandler(this.dialog(), this.resizeThumb);
		setDisplay(this.resizeThumb, true);
		this.#resizeHandler.enabled = true;
	}

	setTitle(title: string) {
		this.title.innerText = title;
		return this;
	}

	showRunning(flag: boolean | null = null) {
		const classList = (this.progressBar.firstElementChild as HTMLElement).classList;
		const clazz = "progress-showWorking";
		if (flag && !classList.contains(clazz)) {
			classList.add(clazz);
		} else if (!flag) {
			classList.remove(clazz);
		}
	}

	setDisabled(flag: boolean, cursor: string | null = null) {
		setDisplay(this.disableOverlay, flag);
		if (cursor) { this.disableOverlay.style.cursor = cursor; }
	}

	dialog(): HTMLDialogElement {
		return this.#dialogElem;
	}

	capturePosition() {
		this.#lastPosition = this.dialog().getBoundingClientRect();
	}

	positionDialog() {
		if (this.#lastPosition) {
			this.dialog().style.top = `${this.#lastPosition.top}px`;
			this.dialog().style.left = `${this.#lastPosition.left}px`;
		}
	}

	beforeOpen() {
		//to be overwritten
	}

	#open(cb: ((dlg: this) => void) | null, modal = false) {

		this.positionDialog();
		this.beforeOpen();
		if (cb) {
			cb(this);
		}
		if (modal) {
			this.dialog().showModal();
		} else {
			this.dialog().show();
		}
		if (this.#dragHandler) {
			if (!this.#lastPosition) {
				this.#dragHandler.setStartPosition(0, this.dialog().style.marginTop);
			}
			this.#dragHandler.startWorking();
		}
		if (this.#resizeHandler) {
			this.#resizeHandler.startWorking();
		}
	}

	isOpen() {
		return this.dialog().open;
	}

	open(cb: ((dlg: this) => void) | null = null) {
		this.#open(cb, false);
	}

	openModal(cb: ((dlg: this) => void) | null = null) {
		this.#open(cb, true);
	}

	close() {
		this.capturePosition();
		this.#dragHandler?.stop();
		this.#resizeHandler?.stop();
		this.dialog().close();
	}
}

/**
 * Standard dialog e.g. for confirmation/message/input
 */
export class StandardDialog extends ViewDialog {

	inputField!: TextfieldComp;

	pbOk!: HTMLButtonElement;
	pbCancel!: HTMLButtonElement;

	constructor(parent: HTMLElement) {
		super();
		this.parentElem = parent;
		this.initialize();
	}

	initialize() {
		this.state.runInitialization(() => {
			this.createDialogElement();
			this.createDefaultContentContainer();

			this.dialog().classList.add("std-dialog");
			this.viewArea.classList.add("std-dlg-content-area");

			dolem(this.commandArea)
				.add("button", (btn) => {
					this.pbOk = btn.class("std-dlg-button").html("Ok").elem as HTMLButtonElement;
				})
				.add("button", (btn) => {
					this.pbCancel = btn.class("std-dlg-button").html("Cancel").elem as HTMLButtonElement;
					this.pbCancel.autofocus = true;
				})

			this.initDragging();
		});
	}

	#setupStandardActions<T>(cb: (value: T | null) => void, isInput = false) {
		onClicked(this.pbOk, () => {
			this.close();
			cb((isInput ? this.inputField.getValue() : true) as T);
		});

		onClicked(this.pbCancel, () => {
			this.close();
			cb(null);
		});
	}

	capturePosition() {
		//do not save last position
	}

	openConfirmation(msg: DlgMessage, cb: (value: boolean) => void) {
		this.pbOk.innerText = "Yes";
		this.pbCancel.innerText = "No";
		this.#setupStandardActions<boolean>((value) => cb(value ?? false));

		this.setTitle(msg.title ? msg.title : "Confirmation required");
		this.viewArea.innerHTML = msg.message;

		this.openModal(null);
	}

	openInput(msg: DlgMessage, cb: (value: string) => void) {
		this.pbOk.innerText = "Ok";
		this.pbCancel.innerText = "Cancel";
		const inputId = "standard-dialog-input";

		const value = msg.data ? msg.data : "";

		this.#setupStandardActions<string>((value) => cb(value ?? ""), true);
		this.setTitle(msg.title ? msg.title : "Input");
		this.viewArea.innerHTML = `
			<textfield-comp style="flex-direction: column; gap: 10px; align-items: start;">
				<label>${msg.message}</label>
				<input style="width: 100%; box-sizing: border-box;" value="${value}" />
			</textfield-comp>
			`;

		this.inputField = this.querySelect("textfield-comp") as TextfieldComp;

		this.openModal(null);
		this.inputField.ctrl.focus();
		this.inputField.ctrl.select();
	}
}

/*********************************************
 * UI Handler and Data classes
 *********************************************/

/**
 */
export class SimpleTableHandler {
	tableElem: HTMLTableElement;
	tableBody: HTMLTableSectionElement;
	tableData: TableData | null = null;
	ascOrder = false;
	sortIcon: ActionIcon;


	constructor(tableElem: HTMLTableElement) {
		this.tableElem = tableElem;
		this.tableBody = this.tableElem.querySelector('tbody') as HTMLTableSectionElement;

		this.sortIcon = this.getHeader(0).getElementsByTagName("a-icon")[0];
	}

	getHeader(idx: number) {
		return this.tableElem.getElementsByTagName("th")[idx];
	}

	setData(tableData: TableData) {
		this.clearData();
		this.tableData = tableData;

		this.tableData.rows.forEach((rowData, rowKey) => {
			const row = document.createElement("tr");
			row.className = "wkv";

			rowData.forEach((colVal, colKey) => {
				const col: HTMLTableCellElement = document.createElement("td");
				col.className = "wkv";
				col.innerHTML = colVal;
				(col as TableCellElement).value = colKey;
				onClicked(col, (evt) => { this.tableData?.cellClick(rowKey, colKey, evt); });
				onDblClicked(col, (evt) => { this.tableData?.cellDblClick(rowKey, colKey, evt); });
				row.appendChild(col);
			});

			this.tableBody.appendChild(row);
		});
	}

	clearData() {
		this.tableData = null;
		this.tableBody.replaceChildren();
	}

	sortByColumn(colIdx: number) {
		this.ascOrder = !this.ascOrder;
		const rows = Array.from(this.tableBody.querySelectorAll('tr'));

		rows.sort((rowA: HTMLElement, rowB: HTMLElement) => {
			const cellA = (rowA.querySelectorAll('td')[colIdx].textContent ?? "").trim();
			const cellB = (rowB.querySelectorAll('td')[colIdx].textContent ?? "").trim();

			return this.ascOrder ? cellA.localeCompare(cellB) : cellB.localeCompare(cellA);
		});

		this.tableBody.replaceChildren();
		this.tableBody.append(...rows);
	}

	toggleColSort() {
		this.sortIcon.switch();
	}

	filterRows(colIdx: number, filterText: string) {
		const rows = Array.from(this.tableBody.querySelectorAll('tr'));
		const filter = filterText.toLowerCase();

		rows.forEach((row: HTMLElement) => {
			const cellVal = row.querySelectorAll('td')[colIdx].textContent ?? "";
			row.style.display = cellVal.toLowerCase().includes(filter) ? "" : "none";
		});
	}

	//TODO: refactoring table ctrl
	newCellInputField(cellComp: TableCellInputComp) {
		const ctrl: HTMLInputElement = document.createElement('input');

		//props = { ...props };

		ctrl.type = "text";
		ctrl.classList.add(cellComp.clazz ? cellComp.clazz : "wkv-tblcell-edit-tf");

		let datalistElem: HTMLDataListElement | null = null;

		if (cellComp?.booleanValue != null) {
			ctrl.type = "checkbox";
			ctrl.checked = cellComp.booleanValue;
			ctrl.style.width = "20px";
			onClicked(ctrl, () => { ctrl.value = typeUtil.stringFromBoolean(ctrl.checked) ?? "" });
		} else if (cellComp.datalist?.length > 0) {
			datalistElem = document.createElement("datalist");
			datalistElem.id = newUId();
			cellComp.datalist.forEach((entry: string) => {
				const item = document.createElement("option");
				item.value = entry;
				datalistElem!.append(item);
			});
			ctrl.setAttribute("list", datalistElem.id);
		}
		return { input: ctrl, datalist: datalistElem };
	}
}

/**
 * Table cell input component wrapper
 */
export class TableCellInputComp {
	ctrl: HTMLInputElement | null;
	clazz: string;
	booleanValue: boolean | null;
	datalist: string[];

	constructor() {
		this.ctrl = null;
		this.clazz = "";
		this.booleanValue = null;
		this.datalist = [];
	}
	setClass(clazz: string) {
		this.clazz = clazz;
		return this;
	}
	setBooleanValue(booleanValue: boolean | null) {
		this.booleanValue = booleanValue;
		return this;
	}
	setDatalist(datalist: string[]) {
		this.datalist = datalist;
		return this;
	}
	setCtrl(ctrl: HTMLInputElement) {
		this.ctrl = ctrl;
		return this;
	}

}

/**
 * Table data represented as 
 * - map of rows (key:row)
 *  - each row a map of columns (key:column)
 */
export class TableData {
	rows: Map<string, Map<string, string>>;
	cellClick: (rowKey: string, colKey: string, evt: MouseEvent) => void;
	cellDblClick: (rowKey: string, colKey: string, evt: MouseEvent) => void;

	constructor() {
		this.rows = new Map();
		this.cellClick = () => { };
		this.cellDblClick = () => { };
	}

	addRow(key: string, columns: Map<string, string>) {
		this.rows.set(key, columns);
	}
}

/**
 */
export class SplitBarHandler {

	static #dummyElem = document.createElement("span");
	static #dragOverlay = (() => {
		const overlay = document.createElement("div");
		overlay.className = "work-view-splitdrag-overlay";
		return overlay;
	})();

	dummyOffset = {
		width: 1000,
		height: 2000
	};

	splitter: HTMLElement;

	compBefore = SplitBarHandler.#dummyElem;
	compAfter = SplitBarHandler.#dummyElem;
	orientation = "v";
	moveSplitter = false;
	workClass = "splitter-working";
	typeClass = "vsplit";

	beforeSik: { pctWidth: string | null, pctHeight: string | null } = { pctWidth: null, pctHeight: null };
	afterSik: { pctWidth: string | null, pctHeight: string | null } = { pctWidth: null, pctHeight: null };
	hasPercentValues = false;

	isChanged = false;
	resizeListener: (() => void) | null = null;

	clickPoint!: { evt: MouseEvent, offsetLeft: number, offsetTop: number, beforeWidth: number, beforeHeight: number, afterHeight: number, afterWidth: number };

	barrierActionBefore: (handler: SplitBarHandler, value: number) => boolean = () => { return false; };
	barrierActionAfter: (handler: SplitBarHandler, value: number) => boolean = () => { return false; };

	constructor(splitter: HTMLElement) {
		this.splitter = splitter;
	}

	build() {
		this.typeClass = this.orientation + "split";

		this.beforeSik.pctWidth = this.compBefore.style.width.endsWith("%") ? this.compBefore.style.width : null;
		this.beforeSik.pctHeight = this.compBefore.style.height.endsWith("%") ? this.compBefore.style.height : null;
		this.afterSik.pctWidth = this.compAfter.style.width.endsWith("%") ? this.compAfter.style.width : null;
		this.afterSik.pctHeight = this.compAfter.style.height.endsWith("%") ? this.compAfter.style.height : null;

		this.hasPercentValues = !!(this.beforeSik.pctWidth || this.beforeSik.pctHeight || this.afterSik.pctWidth || this.afterSik.pctHeight);

		if (this.hasPercentValues) {
			this.resizeListener = () => {
				this.#adjustPercentValues();
			};
			window.addEventListener("resize", this.resizeListener);
		}

		this.splitter.onmousedown = (evt: MouseEvent) => {
			this.#onDragStart(evt);
		}
		return this;
	}

	setCompBefore(elem: HTMLElement) {
		this.compBefore = elem;
		return this;
	}

	setCompAfter(elem: HTMLElement) {
		this.compAfter = elem;
		return this;
	}

	setBarrierActionBefore(cb: (handler: SplitBarHandler, value: number) => boolean) {
		this.barrierActionBefore = cb;
		return this;
	}

	setBarrierActionAfter(cb: (handler: SplitBarHandler, value: number) => boolean) {
		this.barrierActionAfter = cb;
		return this;
	}

	setToHorizontalOrientation() {
		this.orientation = "h";
		this.typeClass = this.orientation + "split";
		return this;
	}

	getSplitter(): HTMLElement {
		return this.splitter;
	}

	#setOverlayActive(flag: boolean) {
		//avoid cursor flicker with overlay
		if (flag) {
			SplitBarHandler.#dragOverlay.classList.add(this.typeClass);
			document.body.appendChild(SplitBarHandler.#dragOverlay);
		} else {
			SplitBarHandler.#dragOverlay.remove();
			SplitBarHandler.#dragOverlay.classList.remove(this.typeClass);
		}
	}

	#adjustPercentValues() {
		if (this.isChanged) {
			if (this.beforeSik.pctWidth) {
				this.compBefore.style.width = this.beforeSik.pctWidth;
			}
			if (this.beforeSik.pctHeight) {
				this.compBefore.style.height = this.beforeSik.pctHeight;
			}
			if (this.afterSik.pctWidth) {
				this.compAfter.style.width = this.afterSik.pctWidth;
			}
			if (this.afterSik.pctHeight) {
				this.compAfter.style.height = this.afterSik.pctHeight;
			}
			this.isChanged = false;
		}
	}

	#onDragStart(evt: MouseEvent) {
		this.splitter.classList.toggle(this.workClass);

		this.#setOverlayActive(true);

		this.clickPoint = {
			evt,
			offsetLeft: this.splitter.offsetLeft,
			offsetTop: this.splitter.offsetTop,

			beforeWidth: this.compBefore.offsetWidth,
			beforeHeight: this.compBefore.offsetHeight,
			afterHeight: this.compAfter.offsetHeight,
			afterWidth: this.compAfter.offsetWidth
		};

		if (this.compBefore === SplitBarHandler.#dummyElem) {
			this.clickPoint.beforeWidth = this.dummyOffset.width;
			this.clickPoint.beforeHeight = this.dummyOffset.height;
		}
		if (this.compAfter === SplitBarHandler.#dummyElem) {
			this.clickPoint.afterWidth = this.dummyOffset.width;
			this.clickPoint.afterHeight = this.dummyOffset.height;
		}

		document.onmousemove = (evt) => {
			this.#doDrag(evt);
		};

		document.onmouseup = () => {
			document.onmousemove = document.onmouseup = null;
			this.#setOverlayActive(false);
			this.splitter.classList.toggle(this.workClass);
		}
	}

	#doDrag(evt: MouseEvent) {
		this.isChanged = true;
		const delta = {
			x: evt.clientX - this.clickPoint.evt.clientX,
			y: evt.clientY - this.clickPoint.evt.clientY
		};

		if (this.orientation === "v") {
			this.#doVDrag(delta);
		} else if (this.orientation === "h") {
			this.#doHDrag(delta);
		}
	}

	#doVDrag(delta: { x: number, y: number }) {
		delta.x = Math.min(Math.max(delta.x, -this.clickPoint.beforeWidth),
			this.clickPoint.afterWidth);

		const val = this.clickPoint.offsetLeft + delta.x;
		if (this.barrierActionBefore(this, val)) { return; }

		if (this.moveSplitter) {
			this.splitter.style.left = val + "px";
		}
		this.compBefore.style.width = (this.clickPoint.beforeWidth + delta.x) + "px";
		this.compAfter.style.width = (this.clickPoint.afterWidth - delta.x) + "px";
	}

	#doHDrag(delta: { x: number, y: number }) {
		delta.y = Math.min(Math.max(delta.y, -this.clickPoint.beforeHeight),
			this.clickPoint.afterHeight);

		const val = this.clickPoint.offsetTop + delta.y;
		if (this.barrierActionBefore(this, val)) { return; }

		if (this.moveSplitter) {
			this.splitter.style.top = val + "px";
		}
		this.compBefore.style.height = (this.clickPoint.beforeHeight + delta.y) + "px";
		this.compAfter.style.height = (this.clickPoint.afterHeight - delta.y) + "px";
	}

	stop() {
		document.dispatchEvent(new Event("mouseup", { bubbles: true, cancelable: true }));
	}
}

/**
 */
export class DialogDragHandler {
	#viewDialog?: ViewDialog;
	#dlg: HTMLElement;
	#handleElem: HTMLElement;
	#active = false;
	#start = { x: 0, y: 0 };
	#startPos = { left: 0, top: 0 };

	#triggerFilter: (evt: PointerEvent) => boolean = () => false;
	enabled = false;

	constructor(dialog: ViewDialog | HTMLElement, handleElem: HTMLElement) {
		if (dialog instanceof ViewDialog) {
			this.#viewDialog = dialog;
			this.#dlg = this.#viewDialog.dialog();
		} else {
			this.#dlg = dialog;
		}
		this.#handleElem = handleElem;
	}

	startWorking() {
		if (!this.enabled) { return this; }
		this.#handleElem.addEventListener('pointerdown', this.#onPointerDown);
		window.addEventListener('resize', this.#onWindowResize);
		return this;
	}

	stop() {
		if (!this.enabled) { return; }
		this.#stopDragging(null);
		this.#handleElem.removeEventListener('pointerdown', this.#onPointerDown);
		window.removeEventListener('resize', this.#onWindowResize);
	}

	#stopDragging(evt: PointerEvent | null) {
		if (!this.enabled) { return; }
		this.#active = false;
		if (evt) {
			this.#handleElem.releasePointerCapture(evt.pointerId);
		}
		document.removeEventListener('pointermove', this.#onPointerMove);
		document.removeEventListener('pointerup', this.#onPointerUp);
		document.removeEventListener('pointercancel', this.#onPointerUp);

		this.#viewDialog?.capturePosition();
	}

	setStartPosition(leftVal: number | string, topVal: number | string) {
		leftVal = typeUtil.isString(leftVal) ? Number.parseInt(leftVal as string, 10) : leftVal as number;
		topVal = typeUtil.isString(topVal) ? Number.parseInt(topVal as string, 10) : topVal as number;

		//center by default
		const left = leftVal == 0 ? Math.max(0, (window.innerWidth - this.#dlg.offsetWidth) / 2) : leftVal;
		const top = topVal == 0 ? Math.max(0, (window.innerHeight - this.#dlg.offsetHeight) / 2) : topVal;

		this.#dlg.style.left = Math.round(left) + 'px';
		this.#dlg.style.top = Math.round(top) + 'px';
		return this;
	}

	setTriggerFilter(cb: (evt: PointerEvent) => boolean) {
		this.#triggerFilter = cb;
		return this;
	}

	#onPointerDown = (evt: PointerEvent) => {
		if (this.#triggerFilter(evt)) return;
		this.#handleElem.setPointerCapture(evt.pointerId);
		this.#active = true;
		this.#start.x = evt.clientX;
		this.#start.y = evt.clientY;
		this.#startPos.left = Number.parseFloat(this.#dlg.style.left) || 0;
		this.#startPos.top = Number.parseFloat(this.#dlg.style.top) || 0;
		document.addEventListener('pointermove', this.#onPointerMove);
		document.addEventListener('pointerup', this.#onPointerUp);
		document.addEventListener('pointercancel', this.#onPointerUp);
	};

	#onPointerUp = (evt: PointerEvent) => {
		this.#stopDragging(evt);
	};

	#onPointerMove = (evt: PointerEvent) => {
		if (!this.#active) return;
		evt.preventDefault();
		const dx = evt.clientX - this.#start.x;
		const dy = evt.clientY - this.#start.y;
		let newLeft = this.#startPos.left + dx;
		let newTop = this.#startPos.top + dy;

		const maxLeft = window.innerWidth - this.#dlg.offsetWidth;
		const maxTop = window.innerHeight - this.#dlg.offsetHeight;
		newLeft = Math.min(Math.max(0, newLeft), maxLeft);
		newTop = Math.min(Math.max(0, newTop), maxTop);

		this.#dlg.style.left = Math.round(newLeft) + 'px';
		this.#dlg.style.top = Math.round(newTop) + 'px';
	};

	#onWindowResize = () => {
		const left = Number.parseFloat(this.#dlg.style.left) || 0;
		const top = Number.parseFloat(this.#dlg.style.top) || 0;
		const maxLeft = Math.max(0, window.innerWidth - this.#dlg.offsetWidth);
		const maxTop = Math.max(0, window.innerHeight - this.#dlg.offsetHeight);
		if (left > maxLeft) this.#dlg.style.left = Math.round(maxLeft) + 'px';
		if (top > maxTop) this.#dlg.style.top = Math.round(maxTop) + 'px';
	};
}

/**
 */
export class DialogResizeHandler {
	#dlg: HTMLElement;
	#handleElem: HTMLElement;

	enabled = false;

	startX = 0;
	startY = 0;
	startWidth = 0;
	startHeight = 0;
	startLeft = 0;
	startTop = 0;
	cfX = 0;
	cfY = 0;

	constructor(dialog: HTMLElement, handleElem: HTMLElement) {
		this.#dlg = dialog;
		this.#handleElem = handleElem;
	}

	startWorking() {
		if (!this.enabled) { return this; }
		this.#handleElem.addEventListener('pointerdown', this.#onPointerDown);
		return this;
	}

	stop() {
		if (!this.enabled) { return; }
		this.#handleElem.removeEventListener('pointerdown', this.#onPointerDown);
	}

	#stopResize = (evt: PointerEvent | null) => {
		if (!this.enabled) { return; }
		if (evt) {
			this.#handleElem.releasePointerCapture(evt.pointerId);
		}
		this.#handleElem.removeEventListener('pointermove', this.#onResize);
		this.#handleElem.removeEventListener('pointerup', this.#stopResize);
		this.#handleElem.removeEventListener('pointercancel', this.#stopResize);
	}

	#onPointerDown = (evt: PointerEvent) => {
		const rect = this.#dlg.getBoundingClientRect();

		this.startX = rect.right + this.cfX || 0;
		this.startY = rect.bottom + this.cfY || 0;
		this.startWidth = rect.width;
		this.startHeight = rect.height;
		this.startLeft = rect.left;
		this.startTop = rect.top;

		this.#dlg.style.position = 'fixed';
		this.#dlg.style.left = this.startLeft + 'px';
		this.#dlg.style.top = this.startTop + 'px';
		this.#dlg.style.margin = '0';

		this.#handleElem.setPointerCapture(evt.pointerId);
		this.#handleElem.addEventListener('pointermove', this.#onResize);
		this.#handleElem.addEventListener('pointerup', this.#stopResize);
		this.#handleElem.addEventListener('pointercancel', this.#stopResize);

	}

	#onResize = (evt: PointerEvent) => {
		const dx = evt.clientX - this.startX;
		const dy = evt.clientY - this.startY;

		this.#dlg.style.width = Math.max(0, this.startWidth + dx) + 'px';
		this.#dlg.style.height = Math.max(0, this.startHeight + dy) + 'px';
	}
}

/**
 */
export class AttachmentHandler {

	attachments = new Map<string, DataFile>();
	listElem: HTMLElement;

	constructor(listElem: HTMLElement) {
		this.listElem = listElem;
	}

	addData(dataFile: DataFile): void {
		if (dataFile && !this.attachments.has(dataFile.name)) {
			this.attachments.set(dataFile.name, dataFile);
			this.addDataToList(dataFile);
		}
	}

	addDataToList(dataFile: DataFile): void {
		const item = document.createElement("li");
		item.classList.add("indexed");
		const html = `<span class='${Icons.xRemove("class")} wkv-listitem-ctrl' title='Remove Attachment' style='margin-right: 20px;'></span> <span>${dataFile.name}</span>`;
		item.innerHTML = html;

		this.listElem.appendChild(item);

		onClicked(item.firstElementChild as HTMLElement, (evt) => {
			const name = (evt.target as HTMLElement).parentElement?.lastElementChild?.textContent ?? "";
			this.removeDataFromList(name, item);
		});
	}

	removeDataFromList(name: string, item: HTMLElement): void {
		item.remove();
		this.attachments.delete(name);
	}

	removeAllData(): void {
		this.attachments = new Map();
		this.listElem.innerHTML = "";
	}

	hasData(): boolean {
		return this.attachments.size > 0;
	}

	getData(): Map<string, DataFile> {
		return this.attachments;
	}

}

/**
 */
export class DlgMessage {
    message: string = "";
    title: string = "";
    data?: string | null = null;

	constructor(message: string) {
		this.message = message;
	}
	setTitle(title: string) {
		this.title = title;
		return this;
	}
	setData(data: string) {
		this.data = data;
		return this;
	}
}

/**
 * A simple data binding between a control and a property.
 */
export class DataBinding {
	ctrl: ValueComp;
	property: string;
	constructor(ctrl: ValueComp, property: string) {
		this.ctrl = ctrl;
		this.property = property;
	}
}


/**
 * Notification object classes
 */

export class ViewCollapsedNtf extends Notification {
	constructor(value: boolean) {
		super(value);
	}
}

export class CollapseViewsNtf extends Notification {
	constructor(value: boolean) {
		super(value);
	}

	wantCollapsing(): boolean {
		return this.value as boolean;
	}
}

export class ViewClosedNtf extends Notification {
	constructor() {
		super(true);
	}
}

export class ViewOpenedNtf extends Notification {
	constructor() {
		super(true);
	}
}


