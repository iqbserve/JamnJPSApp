/* Authored by iqbserve.de */

import { dolem, DataList, UIDefaults, newUId, createDomElementFrom, queryName, querySelect, onClicked, onKeyup, onInput, toBooleanValue } from 'core/uitools.mjs';
import * as Icons from 'core/icons.mjs';

/* Types */
import type { ConfigObject, ValueComp } from 'types/commons';

/**
 */
class CompInitializer {
    #initialized = false;

    run(cb: () => void) {
        if (this.#initialized) { return; }
        cb();
        this.#initialized = true;
    }

    reset() {
        this.#initialized = false;
    }

    isInitialized() {
        return this.#initialized;
    }   
}

/**
 */
function getOrCreateCompLabelFor(target: HTMLElement, required: boolean = false): HTMLLabelElement {
    let label = target.querySelector("label") as HTMLLabelElement;
    if (!label) {
        label = document.createElement("label") as HTMLLabelElement;
        if (!required) {
            label.style.display = "none";
        }
    }
    return label;
}

/**
 * View titelbar component
 */
export class ViewTitlebar extends HTMLElement {
    static TagName = "view-titlebar";

    titleText!: HTMLElement;
    leftIconbar!: HTMLElement;
    rightIconbar!: HTMLElement;
    #iconAliasMap: Record<string, string> = {};
    #initializer = new CompInitializer();

    connectedCallback() {
        this.#initializer.run(() => {
            dolem(this).class("view-titlebar").html(`
                <span class="iconbar" data-elem="leftIconbar"></span>
                <span class="titletext" data-elem="title"></span>
                <span class="iconbar" data-elem="rightIconbar" style="flex-direction: row-reverse;"></span>
            `);

            this.titleText = queryName(this, "title");
            this.leftIconbar = queryName(this, "leftIconbar");
            this.rightIconbar = queryName(this, "rightIconbar");
        });
    }

    #setIconAlias(name: string, alias: string) {
        this.#iconAliasMap[alias] = name;
        return this;
    }

    setTitleText(text: string) {
        this.titleText!.innerText = text;
        return this;
    }

    getIcon(name: string, required = true): ActionIcon {
        if (this.#iconAliasMap[name]) {
            name = this.#iconAliasMap[name];
        }
        return querySelect(this, `a-icon[iconname='${name}']`, required) as ActionIcon;
    }

    addIconLeft(options: { alias?: string, title?: string, position?: "start" | "end" }, iconname: string, cb: (evt: Event | null) => void) {
        const icon = ActionIcon.newIcon(iconname).setTitle(options.title ?? "");
        if (options.position === "start") {
            this.leftIconbar.prepend(icon);
        } else {
            this.leftIconbar.appendChild(icon);
        }
        if (options.alias) {
            this.#setIconAlias(iconname, options.alias);
        }
        onClicked(icon, cb);
        return this;
    }

    addIconRight(options: { alias?: string, title?: string, position?: "start" | "end" }, iconname: string, cb: (evt: Event | null) => void) {
        const icon = ActionIcon.newIcon(iconname).setTitle(options.title ?? "");
        if (options.position === "start") {
            this.rightIconbar.prepend(icon);
        } else {
            this.rightIconbar.appendChild(icon);
        }
        if (options.alias) {
            this.#setIconAlias(iconname, options.alias);
        }
        onClicked(icon, cb);
        return this;
    }

    setIconAction(name: string, cb: (evt: Event | null) => void, title?: string) {
        const icon = this.getIcon(name);
        if (title) { icon!.title = title; }
        onClicked(icon, (evt) => { cb(evt); });
        return this;
    }

    setIconVisible(name: string, visible: boolean) {
        const icon = this.getIcon(name, false);
        if (icon) { icon.style.display = visible ? "" : "none"; }
        return this;
    }

    setIconEnabled(name: string, enabled: boolean) {
        const icon = this.getIcon(name, false);
        if (icon) { icon.setEnabled(enabled); }
        return this;
    }
}

/**
 * App titelbar component
 */
export class WbTitlebar extends HTMLElement {
    static TagName = "wb-titlebar";

    titleText!: HTMLElement;
    icoStepup!: HTMLElement;
    icoStepdown!: HTMLElement;
    icoCollapse!: ActionIcon;
    logoLink!: HTMLElement;
    logoImg!: HTMLImageElement;
    #initializer = new CompInitializer();

    connectedCallback() {
        this.#initializer.run(() => {

            const icoUp = Icons.caretup();
            const icoDown = Icons.caretdown();
            const icoCollapse = Icons.collapse();

            this.innerHTML = `
                <a style="min-width: fit-content;">
                    <img class="wtb-item" alt="logo" style="width: 22px; height: 22px;">
                </a>
                <span class="wtb-item" style="min-width: fit-content;">Jamn Workbench -</span>
                <span class="wtb-item" data-elem="titleText" style="width: 100%; user-select: text;">[ ]</span>
                <span class="wtb-item wtb-ctrl-panel">
                    <a-icon iconname=${icoCollapse} title="Expand/Collapse all Views"></a-icon>
                    <span class="icon-separator" style="margin-left: 5px; margin-right: 5px;"></span>
                    <a-icon iconname=${icoUp} title="Backward step through views"></a-icon>
                    <a-icon iconname=${icoDown} title="Forward step through views"></a-icon>
                </span>
            `;

            this.titleText = queryName(this, "titleText");
            this.icoStepup = querySelect(this, `a-icon[iconname='${icoUp}']`);
            this.icoStepdown = querySelect(this, `a-icon[iconname='${icoDown}']`);
            this.icoCollapse = querySelect(this, `a-icon[iconname='${icoCollapse}']`) as ActionIcon;
            this.logoLink = this.firstElementChild as HTMLElement;
            this.logoImg = this.logoLink.firstElementChild as HTMLImageElement;
        });
    }

    setStepViewsDownAction(cb: () => void, title?: string) {
        if (title) { this.icoStepdown!.title = title; }
        onClicked(this.icoStepdown, () => { cb(); });
        return this;
    }

    setStepViewsUpAction(cb: () => void, title?: string) {
        if (title) { this.icoStepup!.title = title; }
        onClicked(this.icoStepup, () => { cb(); });
        return this;
    }

    setCollapseViewsAction(cb: (icon: ActionIcon) => void, title?: string) {
        onClicked(this.icoCollapse, () => {
            cb(this.icoCollapse);
        });
        return this;
    }

    setTitleText(text: string) {
        this.titleText!.innerHTML = `[ ${text} ]`;
    }
}

/**
 * App statusline component
 */
export class WbStatusline extends HTMLElement {
    static TagName = "wb-statusline";

    infoText!: HTMLElement;
    imprintLink!: HTMLElement;
    projectLink!: HTMLElement;
    statusItembar!: HTMLElement;
    #initializer = new CompInitializer();

    connectedCallback() {
        this.#initializer.run(() => {

            const cls = UIDefaults.classes;

            this.innerHTML = `
                <span class="wsl-item" style="width: 30px">Info:</span>
                <span class="wsl-item" data-elem="infoText" style="width: 100%; user-select: text"></span>
                <span data-elem="statusItembar" class="wkv-rowcomp" style="width: fit-content; text-align: right; margin-right: 10px; gap: 15px;">
                </span>
                <span class="wsl-item" style="width: fit-content; text-align: right;">
                    <a class="${cls.wkv_link_ctrl()}" data-elem="imprintLink" style="text-decoration: none">Impressum</a>
                </span>
                <span class="wsl-item" style="width: fit-content; margin-right: 10px; text-align: center">
                    <a class="${Icons.github("class")}" data-elem="projectLink"></a>
                </span>
            `;

            this.infoText = queryName(this, "infoText");
            this.projectLink = queryName(this, "projectLink");
            this.imprintLink = queryName(this, "imprintLink");
            this.statusItembar = queryName(this, "statusItembar");

        });
    }

    setInfoText(text: string) {
        this.infoText.innerHTML = text;
    }

    addStatusItem(item: HTMLElement) {
        this.statusItembar.appendChild(item);
    }
    
    getStatusItem(name: string) : HTMLElement{
        return queryName(this, name, false);
    }
}

/**
 * App sidebar component
 */
export class WbSidebar extends HTMLElement {
    static TagName = "wb-sidebar";

    #topicDefs: Array<ConfigObject> = [];
    #workItemDefs: Array<ConfigObject> = [];
    #itemAction: (featureName: string) => void = () => { };

    #body!: HTMLElement;
    #topicHead!: HTMLElement;
    #topicList!: HTMLElement;
    #menuIcon!: HTMLElement;
    #workIconBar!: HTMLElement;

    connectedCallback() {

        this.innerHTML = `
            <span data-elem="header" class="sidebar-header">
                <a-icon data-elem="menuIcon" iconname="${Icons.menu()}" class="sidebar-header-icon" title="Show/Hide sidebar menu"></a-icon>
                <span data-elem="workIconBar" class="sidebar-header-workicons"></span>
            </span>

            <span data-elem="body" class="sidebar-body">
                <span data-elem="topicHead" class="sbar-topic-head">
                    <a-icon data-elem="toggleExpandIcon" iconname="${Icons.gi_toggleExpand()}" class="sidebar-header-icon" title="Expand/Collapse Topics"
                        style="font-size: 14px; margin-left: 10px">
                    </a-icon>
                    <input data-elem="searchField" class="embedded-search-field" type="text" placeholder="Filter ..."
                        style="width: 50%; max-width: 150px" id="main-sidebar-search-field"/>
                </span>
            </span>
            
            <ul data-elem="topicList" class="sbar-topic-list"></ul>
        `;

        this.#body = queryName(this, "body");
        this.#topicHead = queryName(this, "topicHead");
        this.#workIconBar = queryName(this, "workIconBar");
        this.#topicList = queryName(this, "topicList");
        this.#menuIcon = queryName(this, "menuIcon");

        onClicked(this.#menuIcon, () => {
            this.toggleCollapse();
        });

        const expandIcon = queryName(this, "toggleExpandIcon");
        onClicked(expandIcon, () => {
            this.#expandTopics(expandIcon as ActionIcon);
        });

        const searchField = queryName(this, "searchField");
        onKeyup(searchField, (evt) => {
            this.#filterItems((evt.target as HTMLInputElement).value);
        });
    }

    #newWorkIcon(id: string | undefined, iconName: string): HTMLElement {
        const elem = createDomElementFrom(`<a-icon iconname="${iconName}" id="${id}" class="sidebar-header-icon"></a-icon>`) as HTMLElement;
        return elem;
    }

    #onItemClick(evt: Event) {
        const target = evt.target as HTMLElement;
        this.#itemAction(target.dataset.feature ?? "");
    }

    #createTopicList() {

        this.#topicDefs.forEach((topicDef: ConfigObject) => {
            const topicElem = this.#newTopic(topicDef.id as string, topicDef);
            const itemListElem = this.#newTopicList();
            topicElem.append(itemListElem);
            this.#topicList.append(topicElem);

            (topicDef.items as Array<ConfigObject>)?.forEach((itemDef: ConfigObject) => {
                const itemElem = this.#newTopicItem(itemDef.id as string, itemDef.text as string, itemDef.feature as string);
                itemListElem.append(itemElem);
                onClicked(itemElem, (evt) => {
                    this.#onItemClick(evt);
                });
            });
        });
    }

    #newTopic(key: string, def: ConfigObject): HTMLElement {

        const iconClass = Icons.getIconClassString(def.icon as string);
        const text = def.text as string;
        const html = `
        <li class="sbar-topic" name="${text}">
            <span class="sbar-topic-header node-trigger">
                <span class="sbar-topic-icon ${iconClass} node-trigger"></span>
                <span class="sbar-topic-text node-trigger">${text}</span>
            </span>
        </li>`;
        const elem = createDomElementFrom(html) as HTMLElement;

        onClicked(elem, (evt) => {
            //prevent collapsing topic
            const target = evt.target as HTMLElement;
            if (target.classList.contains("node-trigger")) {
                const list = (evt.currentTarget as HTMLElement).lastChild as HTMLElement | null;
                if (list) {
                    if (list.style.display == "none" || list.style.display == "") {
                        list.style.display = "block";
                    } else {
                        list.style.display = "none";
                    }
                }
            }
        });

        return elem;
    }

    #newTopicList(): HTMLElement {
        const html = `<ul class="sbar-item-list"></ul>`;
        return createDomElementFrom(html) as HTMLElement;
    }

    #newTopicItem(id: string, text: string, feature: string): HTMLElement {
        const idAttr = id ? "id=" + id : "";
        const featureAttr = feature ? `data-feature="${feature}"` : "";
        const html = `<li class="sbar-item" ${idAttr} ${featureAttr}>${text}</li>`;
        return createDomElementFrom(html) as HTMLElement;
    }

    #expandTopics(icon: ActionIcon) {
        let displayVal = "";
        icon.switch({
            cb: (icon, flag) => {
                icon.title = flag ? "Collapse Topics" : "Expand Topics";
                displayVal = flag ? "block" : "none";
            }
        });

        const topics = this.querySelectorAll<HTMLElement>("ul.sbar-item-list")
        for (const list of topics) {
            list.style.display = displayVal;
        }
    }

    #filterItems(text = "") {
        const filter = text.trim().toLowerCase();
        const items = this.querySelectorAll<HTMLElement>("li.sbar-item")
        const hasFilter = filter.length > 0;

        if (hasFilter) {
            this.#topicHead.classList.add("topic-head-freez");
        } else {
            this.#topicHead.classList.remove("topic-head-freez");
        }

        const showItem = (flag: boolean, item: HTMLElement) => {
            const topic = item.parentElement?.parentElement as HTMLElement;

            item.style.display = flag ? "" : "none";
            if (flag) {
                //ensure items are visible - not collapsed
                if (item.parentElement) { item.parentElement.style.display = "block"; }
            };
            if (item.parentElement?.querySelectorAll('li:not([style*="display: none;"])').length === 0) {
                topic.style.display = "none";
            } else {
                topic.style.display = "block";
            }
        };

        let itemText: string;
        for (const item of items) {
            if (hasFilter) {
                itemText = item.innerText.trim().toLowerCase();
                if (itemText.includes(filter)) {
                    showItem(true, item);
                } else {
                    showItem(false, item);
                }
            } else {
                showItem(true, item);
            }
        }
    }

    #createWorkItemPanel() {
        this.#workItemDefs.forEach(def => this.addHeaderWorkIcon(def));
    }

    setItemAction(cb: (featureName: string) => void) {
        this.#itemAction = cb;
        return this;
    }

    setTopicDefs(topicDefs: Array<ConfigObject>) {
        this.#topicDefs = topicDefs;
        return this;
    }

    setWorkItemDefs(workItemDefs: Array<ConfigObject>) {
        this.#workItemDefs = workItemDefs;
        return this;
    }

    build() {
        this.#createTopicList();
        this.#createWorkItemPanel();
        return this;
    }

    isCollapsed() {
        return this.#menuIcon.classList.contains("rot90");
    }

    toggleCollapse() {
        if (this.isCollapsed()) {
            this.#topicList.style.display = "block";
            this.#body.style.display = "block";
            this.#menuIcon.classList.toggle("rot90");
            this.style.width = "225px";
        } else {
            this.#topicList.style.display = "none";
            this.#body.style.display = "none";
            this.#menuIcon.classList.toggle("rot90");
            this.style.width = "50px";
        }
    }

    /**
     * { text: , id: , icon:  }
     */
    addHeaderWorkIcon(def: ConfigObject): HTMLElement | null {
        let icon: HTMLElement | null = null;
        const workIconBar = this.#workIconBar;
        if (def.icon) {
            icon = this.#newWorkIcon(def.id as string, def.icon as string);
            icon.title = def.text ? (def.text as string) : "";
            icon.dataset.feature = def.feature ? (def.feature as string) : "";
            workIconBar.append(icon);

            onClicked(icon, (evt) => {
                this.#onItemClick(evt);
            });
        }
        return icon;
    }

    getItem(featureId: string): HTMLElement | null {
        return this.#topicList.querySelector(`li[data-feature="${featureId.trim()}"]`);
    }

    getWorkPanelIcon(featureId: string): ActionIcon | null {
        return this.#workIconBar.querySelector(`a-icon[data-feature="${featureId.trim()}"]`);
    }
}

/**
 * Action icon component
 */
export class ActionIcon extends HTMLElement {
    static TagName = "a-icon";

    static newIcon(iconname: string): ActionIcon {
        const icon = document.createElement(ActionIcon.TagName) as ActionIcon;
        icon.setAttribute("iconname", iconname);
        return icon;
    }

    static observedAttributes = ['iconname'];

    iconname = "";
    #initialized = false;

    constructor() {
        super();
    }

    #getIconClasses(): string[] {
        return Icons.getIconClasses(this.iconname);
    }

    #getShapeClass(idx = 0): string {
        return Icons.getIconShapeClasses(this.iconname)[idx];
    }

    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
        if (name === "iconname" && !this.#initialized) {
            this.iconname = newValue ?? "";
            this.classList.add(...this.#getIconClasses(), UIDefaults.classes.wkv_action_icon());
            this.#initialized = true;
        }
    }

    hasInitialShape(): boolean {
        return this.classList.contains(this.#getShapeClass(0));
    }

    setEnabled(flag: boolean) {
        this.classList.toggle("icon-disabled", !flag);
    }

    switch(options?: { flag?: boolean, cb?: (icon: ActionIcon, flag: boolean) => void }): void {
        const opts = { flag: this.hasInitialShape(), cb: null, ...options };

        if (opts.flag) {
            this.classList.remove(this.#getShapeClass(0));
            this.classList.add(this.#getShapeClass(1));
        } else {
            this.classList.add(this.#getShapeClass(0));
            this.classList.remove(this.#getShapeClass(1));
        }
        if (opts.cb) {
            opts.cb(this, opts.flag);
        }
    }

    setTitle(title: string) {
        this.setAttribute("title", title);
        return this;
    }
}

/**
 * Simple CRUD component
 */
export class SimpleCrudComp extends HTMLElement implements ValueComp {
    static TagName = "simple-crud-comp";

    static ICON_ERASE = "iconErase";
    static ICON_SAVE = "iconSave";
    static ICON_DELETE = "iconDelete";
    static SEPARATOR = "separator";

    static observedAttributes = ['placeholder', 'title', 'field-width'];

    #tfData!: HTMLInputElement;
    #lbData!: HTMLLabelElement;
    #dataList!: DataList;

    #actionBar!: HTMLElement;
    #iconErase!: ActionIcon;
    #iconSave!: ActionIcon;
    #iconDelete!: ActionIcon;
    #separator!: HTMLElement;

    #initializer = new CompInitializer();

    attributeChangedCallback(name: string, oldValue: string, newValue: string) {
        this.connectedCallback();
        if (name === 'placeholder') {
            this.#tfData.setAttribute('placeholder', newValue);
        } else if (name === 'title') {
            this.#tfData.setAttribute('title', newValue);
        } else if (name === 'field-width') {
            this.#tfData.style.width = newValue;
        }
    }

    connectedCallback() {
        this.#initializer.run(() => {

            const cls = UIDefaults.classes;
            const tfDataId = newUId();

            this.classList.add(cls.wkv_comp());
            this.style.gap = this.style.gap ? this.style.gap : "10px";

            this.innerHTML = `
                <span class="${cls.wkv_comp()}" style="align-items: center">
                    <datalist></datalist>
                    <label class="wkv-label-ctrl" for="${tfDataId}" style="width: 80px; display: none">Name:</label>
                    <input class="wkv-value-ctrl" type="text" id="${tfDataId}" placeholder="name" style="width: 200px" />
                </span>

                <span class="${cls.wkv_comp()}" style="align-items: center; gap: 20px" data-elem="actionBar">
                    <a-icon iconname="${Icons.eraser()}" title="Clear current selection" style="order: 1">
                    </a-icon>
                    <a-icon iconname="${Icons.save()}" title="Save current selection" style="order: 2">
                    </a-icon>
                    <span class="icon-separator" style="order: 3;" data-elem="separator">
                    </span>
                    <a-icon iconname="${Icons.trash()}" title="Delete current selection" style="order: 4">
                    </a-icon>
                </span>
            `;

            this.#tfData = querySelect(this, `input`) as HTMLInputElement;
            this.#lbData = querySelect(this, `label`) as HTMLLabelElement;
            this.#dataList = new DataList(this.#tfData, querySelect(this, `datalist`) as HTMLDataListElement);

            this.#actionBar = queryName(this, "actionBar") as HTMLElement;
            this.#separator = queryName(this, "separator") as HTMLElement;
            this.#iconErase = querySelect(this, `[iconname="${Icons.eraser()}"]`) as ActionIcon;
            this.#iconSave = querySelect(this, `[iconname="${Icons.save()}"]`) as ActionIcon;
            this.#iconDelete = querySelect(this, `[iconname="${Icons.trash()}"]`) as ActionIcon;

            dolem(this.#tfData).attribs(UIDefaults.attributes.no_text_checks);

        });
    }

    build() {
        this.connectedCallback();
        return this;
    }

    setStyle(styleProps: Record<string, string> | string) {
        dolem(this).style(styleProps);
        return this;
    }

    configure(cb: (comp: SimpleCrudComp, label: HTMLLabelElement, field: HTMLInputElement, actionBar: HTMLElement) => void) {
        cb(this, this.#lbData, this.#tfData, this.#actionBar);
        return this;
    }

    getValue(): string {
        return this.#tfData.value;
    }

    setValue(value: string) {
        this.#tfData.value = value;
    }

    hasValue(): boolean {
        return this.#tfData.value.trim() !== "";
    }

    appendTo(target: HTMLElement) {
        target.append(this);
        return this;
    }

    setLabelText(text: string) {
        this.#lbData.textContent = text;
        return this;
    }

    displayLabel(flag: boolean) {
        this.#lbData.style.display = flag ? "" : "none";
        return this;
    }

    displaySeparator(flag: boolean) {
        this.#separator.style.display = flag ? "" : "none";
        return this;
    }

    setPlaceholder(text: string) {
        this.#tfData.setAttribute("placeholder", text);
        return this;
    }

    setIconPos(name: keyof this, pos: number) {
        (this[name] as ActionIcon).style.order = pos.toString();
        return this;
    }

    setBarPosition(pos: 'right' | 'top' | 'bottom') {
        if (pos == 'right') {
            this.style.setProperty("flex-direction", "row");
        } else if (pos == 'top') {
            this.style.setProperty("flex-direction", "column-reverse");
        } else if (pos == 'bottom') {
            this.style.setProperty("flex-direction", "column");
        }
        return this;
    }

    setFieldWidth(width: string) {
        this.#tfData.style["width"] = width;
        return this;
    }

    setItems(items: string[]) {
        this.#dataList.setOptions(items)
        return this;
    }

    addItem(item: string) {
        this.#dataList.addOption(item);
        return this;
    }

    removeItem(item: string) {
        this.#dataList.removeOption(item);
        return this;
    }

    setSelectionChangedAction(cb: (comp: SimpleCrudComp, evt?: Event) => void) {
        onInput(this.#tfData, (evt: Event) => {
            cb(this, evt);
        });
        return this;
    }

    setClearAction(cb: (comp: SimpleCrudComp, evt?: Event) => void, title?: string) {
        if (title) { this.#iconErase.title = title; }
        onClicked(this.#iconErase, (evt: Event) => {
            cb(this, evt);
        });
        return this;
    }

    setSaveAction(cb: () => void, title?: string) {
        if (title) { this.#iconSave.title = title; }
        onClicked(this.#iconSave, cb);
        return this;
    }

    setDeleteAction(cb: () => void, title?: string) {
        if (title) { this.#iconDelete.title = title; }
        onClicked(this.#iconDelete, cb);
        return this;
    }
}

/**
 * Simple text input component
 */
export class TextfieldComp extends HTMLElement implements ValueComp {
    static TagName = "textfield-comp";

    static observedAttributes = ['placeholder', 'title', 'readonly'];

    label!: HTMLLabelElement;
    ctrl!: HTMLInputElement;
    #initializer = new CompInitializer();

    attributeChangedCallback(name: string, oldValue: string, newValue: string) {
        this.connectedCallback();
        if (name === 'placeholder') {
            this.ctrl.setAttribute('placeholder', newValue);
        } else if (name === 'title') {
            this.ctrl.setAttribute('title', newValue);
        } else if (name === 'readonly') {
            const cls = UIDefaults.classes;
            if (newValue === "true") {
                this.ctrl.classList.add(cls.input_readonly());
                this.ctrl.setAttribute('disabled', 'true');
            } else {
                this.ctrl.classList.remove(cls.input_readonly());
                this.ctrl.removeAttribute('disabled');
            }
        }
    }

    connectedCallback() {
        this.#initializer.run(() => {

            const cls = UIDefaults.classes;
            const id = newUId();

            this.classList.add(cls.wkv_comp());
            this.label = getOrCreateCompLabelFor(this);
            dolem(this.label).class(cls.wkv_label_ctrl()).attribs({ for: id });
            if (!this.contains(this.label)) {
                this.appendChild(this.label);
            }

            this.ctrl = (this.querySelector("input") || document.createElement("input")) as HTMLInputElement;
            const type = this.ctrl.getAttribute('type') || 'text';

            dolem(this.ctrl).class(cls.wkv_value_ctrl()).attribs({ type: type, id: id, ...UIDefaults.attributes.no_text_checks });
            if (!this.contains(this.ctrl)) {
                this.appendChild(this.ctrl);
            }

        });
    }

    setLabelText(text: string) {
        this.label.textContent = text;
        return this;
    }

    setEnabled(flag: boolean) {
        this.ctrl.disabled = !flag;
        return this;
    }

    setValue(value: string) {
        this.ctrl.value = value;
        return this;
    }

    getValue(): string {
        return this.ctrl.value;
    }
}

/**
 * Simple text input component
 */
export class TextareaComp extends HTMLElement implements ValueComp {
    static TagName = "textarea-comp";

    static observedAttributes = ['placeholder', 'title', 'readonly', 'rows'];

    label!: HTMLLabelElement;
    ctrl!: HTMLTextAreaElement;
    #initializer = new CompInitializer();

    attributeChangedCallback(name: string, oldValue: string, newValue: string) {
        this.connectedCallback();
        if (name === 'placeholder') {
            this.ctrl.setAttribute('placeholder', newValue);
        } else if (name === 'title') {
            this.ctrl.setAttribute('title', newValue);
        } else if (name === 'readonly') {
            const cls = UIDefaults.classes;
            if (newValue === "true") {
                this.ctrl.classList.add(cls.textarea_readonly());
                this.ctrl.setAttribute('disabled', 'true');
            } else {
                this.ctrl.classList.remove(cls.textarea_readonly());
                this.ctrl.removeAttribute('disabled');
            }
        } else if (name === 'rows') {
            this.ctrl.setAttribute('rows', newValue);
        }
    }

    connectedCallback() {
        this.#initializer.run(() => {

            const cls = UIDefaults.classes;
            const id = newUId();

            this.classList.add(cls.wkv_comp());
            this.label = getOrCreateCompLabelFor(this);
            dolem(this.label).class(cls.wkv_label_ctrl()).attribs({ for: id });
            if (!this.contains(this.label)) {
                this.appendChild(this.label);
            }

            this.ctrl = (this.querySelector("textarea") || document.createElement("textarea")) as HTMLTextAreaElement;
            dolem(this.ctrl).class(cls.wkv_textarea_ctrl()).attribs({ id: id, ...UIDefaults.attributes.no_text_checks });
            if (!this.contains(this.ctrl)) {
                this.appendChild(this.ctrl);
            }

        });
    }

    setLabelText(text: string) {
        this.label.textContent = text;
        return this;
    }

    setValue(value: string) {
        this.ctrl.value = value;
        return this;
    }

    getValue(): string {
        return this.ctrl.value;
    }
}

/**
 * Simple button component
 */
export class ButtonComp extends HTMLElement {
    static TagName = "button-comp";

    static observedAttributes = ['text', 'iconname', 'title'];

    label!: HTMLLabelElement;
    ctrl!: HTMLButtonElement;
    #initializer = new CompInitializer();

    attributeChangedCallback(name: string, oldValue: string, newValue: string) {
        this.connectedCallback();
        if (name === 'text') {
            this.ctrl.textContent = newValue;
        } else if (name === 'title') {
            this.ctrl.setAttribute('title', newValue);
        } else if (name === 'iconname') {
            this.ctrl.classList.add(...Icons.getIconClasses(newValue), UIDefaults.classes.wkv_button_icon());
        }
    }

    connectedCallback() {
        this.#initializer.run(() => {

            const cls = UIDefaults.classes;
            const id = newUId();

            this.classList.add(cls.wkv_comp());

            this.label = getOrCreateCompLabelFor(this);
            dolem(this.label).class(cls.wkv_label_ctrl()).attribs({ for: id });
            if (!this.contains(this.label)) {
                this.appendChild(this.label);
            }

            this.ctrl = (this.querySelector("button") || document.createElement("button")) as HTMLButtonElement;
            dolem(this.ctrl).class(cls.wkv_button_ctrl()).attribs({ type: "button", id: id });
            if (!this.contains(this.ctrl)) {
                this.appendChild(this.ctrl);
            }

        });
    }

    setLabelText(text: string) {
        this.label.textContent = text;
        return this;
    }

    setText(text: string) {
        this.ctrl.textContent = text;
        return this;
    }

    setAction(cb: () => void, title?: string) {
        if (title) { this.ctrl.title = title; }
        onClicked(this.ctrl, cb);
        return this;
    }

    setEnabled(flag: boolean) {
        this.ctrl.disabled = !flag;
        return this;
    }

}

/**
 * Simple icon bar component
 */
export class IconbarComp extends HTMLElement {
    static TagName = "iconbar-comp";

    static observedAttributes = [];

    #icons: Record<string, ActionIcon> = {};
    #initializer = new CompInitializer();

    attributeChangedCallback(name: string, oldValue: string, newValue: string) {
        this.connectedCallback();
    }

    connectedCallback() {
        this.#initializer.run(() => {

            const cls = UIDefaults.classes;

            this.classList.add(cls.wkv_comp());

            // Collect child a-icon elements

            for (const icon of this.querySelectorAll(ActionIcon.TagName)) {
                const name = icon.getAttribute('iconname');
                if (name) {
                    this.#icons[name] = icon as ActionIcon;
                }
            }

        });
    }

    getIcons(): Record<string, ActionIcon> {
        return this.#icons;
    }
    getIcon(name: string) {
        return this.#icons[name];
    }
}

/**
 * Simple radiobutton input component
 */
export class RadioButtonComp extends HTMLElement implements ValueComp {
    static TagName = "radio-button-comp";

    static observedAttributes = ['label', 'group', 'title'];

    label!: HTMLLabelElement;
    ctrl!: HTMLInputElement;
    #initializer = new CompInitializer();

    attributeChangedCallback(name: string, oldValue: string, newValue: string) {
        this.connectedCallback();
        if (name === 'label') {
            this.label.textContent = newValue;
        } else if (name === 'group') {
            this.ctrl.setAttribute('name', newValue);
        } else if (name === 'title') {
            this.ctrl.setAttribute('title', newValue);
        }
    }

    connectedCallback() {
        this.#initializer.run(() => {

            const cls = UIDefaults.classes;
            const id = newUId();

            this.classList.add(cls.wkv_comp());

            this.ctrl = (this.querySelector("input") || document.createElement("input")) as HTMLInputElement;
            dolem(this.ctrl).class(cls.wkv_value_ctrl(), cls.wkv_radiobutton_ctrl()).attribs({ type: "radio", id: id });
            if (!this.contains(this.ctrl)) {
                this.appendChild(this.ctrl);
            }

            this.label = getOrCreateCompLabelFor(this, true);
            dolem(this.label).class(cls.wkv_label_ctrl()).attribs({ for: id });
            if (!this.contains(this.label)) {
                this.appendChild(this.label);
            }

        });
    }

    setLabelText(text: string) {
        this.label.textContent = text;
        return this;
    }

    setEnabled(flag: boolean) {
        this.ctrl.disabled = !flag;
        return this;
    }

    setValue(value: string) {
        const newValue = toBooleanValue(value);
        if (this.ctrl.checked === newValue) {
            return this;
        }
        this.ctrl.checked = newValue;
        this.ctrl.dispatchEvent(
            new Event("change", { bubbles: true })
        );
        return this;
    }

    getValue(): string {
        return this.ctrl.checked.toString();
    }

    isChecked(): boolean {
        return this.ctrl.checked;
    }
}

/**
 * Simple radiobutton input component
 */
export class CheckBoxComp extends HTMLElement implements ValueComp {
    static TagName = "check-box-comp";

    static observedAttributes = ['label', 'title'];

    label!: HTMLLabelElement;
    ctrl!: HTMLInputElement;
    #initializer = new CompInitializer();

    attributeChangedCallback(name: string, oldValue: string, newValue: string) {
        this.connectedCallback();
        if (name === 'label') {
            this.label.textContent = newValue;
        } else if (name === 'title') {
            this.ctrl.setAttribute('title', newValue);
        }
    }

    connectedCallback() {
        this.#initializer.run(() => {
            const cls = UIDefaults.classes;
            const id = newUId();

            this.classList.add(cls.wkv_comp());

            this.ctrl = (this.querySelector("input") || document.createElement("input")) as HTMLInputElement;
            dolem(this.ctrl).class(cls.wkv_value_ctrl(), cls.wkv_checkbox_ctrl()).attribs({ type: "checkbox", id: id });
            if (!this.contains(this.ctrl)) {
                this.appendChild(this.ctrl);
            }

            this.label = getOrCreateCompLabelFor(this, true);
            dolem(this.label).class(cls.wkv_label_ctrl()).attribs({ for: id });
            if (!this.contains(this.label)) {
                this.appendChild(this.label);
            }

        });
    }

    setLabelText(text: string) {
        this.label.textContent = text;
        return this;
    }

    setEnabled(flag: boolean) {
        this.ctrl.disabled = !flag;
        return this;
    }

    setValue(value: string) {
        this.ctrl.checked = toBooleanValue(value);
        return this;
    }

    getValue(): string {
        return this.ctrl.checked.toString();
    }

    isChecked(): boolean {
        return this.ctrl.checked;
    }
}


/**
 * Simple combobox input component
 */
export class ComboboxComp extends HTMLElement implements ValueComp {
    static TagName = "combobox-comp";

    static observedAttributes = ['placeholder', 'title', 'options'];

    label!: HTMLLabelElement;
    ctrl!: HTMLInputElement;
    #dataList!: DataList;
    #initializer = new CompInitializer();

    attributeChangedCallback(name: string, oldValue: string, newValue: string) {
        this.connectedCallback();
        if (name === 'placeholder') {
            this.ctrl.setAttribute('placeholder', newValue);
        } else if (name === 'title') {
            this.ctrl.setAttribute('title', newValue);
        } else if (name === 'options') {
            this.#dataList.setOptions(newValue.split(','));
        }
    }

    connectedCallback() {
        this.#initializer.run(() => {

            const cls = UIDefaults.classes;

            const type = this.getAttribute('type') || 'text';
            const id = newUId();

            this.classList.add(cls.wkv_comp());

            this.label = getOrCreateCompLabelFor(this);
            dolem(this.label).class(cls.wkv_label_ctrl()).attribs({ for: id });
            if (!this.contains(this.label)) {
                this.appendChild(this.label);
            }

            this.ctrl = (this.querySelector("input") || document.createElement("input")) as HTMLInputElement;
            dolem(this.ctrl).class(cls.wkv_value_ctrl()).attribs({ type: type, id: id, ...UIDefaults.attributes.no_text_checks });
            if (!this.contains(this.ctrl)) {
                this.appendChild(this.ctrl);
            }

            const dataListElement = document.createElement("datalist") as HTMLDataListElement;
            this.appendChild(dataListElement);
            this.#dataList = new DataList(this.ctrl, dataListElement);

        });
    }

    setLabelText(text: string) {
        this.label.textContent = text;
        return this;
    }

    setEnabled(flag: boolean) {
        this.ctrl.disabled = !flag;
        return this;
    }

    setValue(value: string) {
        this.ctrl.value = value;
        return this;
    }

    getValue(): string {
        return this.ctrl.value;
    }
}

export function registerUIWebComponents() {
    customElements.define(WbTitlebar.TagName, WbTitlebar);
    customElements.define(WbSidebar.TagName, WbSidebar);
    customElements.define(WbStatusline.TagName, WbStatusline);
    customElements.define(ViewTitlebar.TagName, ViewTitlebar);
    customElements.define(ActionIcon.TagName, ActionIcon);
    customElements.define(SimpleCrudComp.TagName, SimpleCrudComp);
    customElements.define(TextfieldComp.TagName, TextfieldComp);
    customElements.define(TextareaComp.TagName, TextareaComp);
    customElements.define(ButtonComp.TagName, ButtonComp);
    customElements.define(IconbarComp.TagName, IconbarComp);
    customElements.define(RadioButtonComp.TagName, RadioButtonComp);
    customElements.define(CheckBoxComp.TagName, CheckBoxComp);
    customElements.define(ComboboxComp.TagName, ComboboxComp);
}

