/* Authored by iqbserve.de */

/**
 * Utility functions for DOM manipulation and UI defaults
 */

/**
 */
export function newUId(prefix?: string): string {
    return (prefix ?? "") + Math.random().toString(32).slice(5);
}

/**
 */
export function setVisibility(elem: HTMLElement, flag: boolean): HTMLElement {
    elem.style["visibility"] = flag ? "visible" : "hidden";
    return elem;
}

/**
 */
export function setDisplay(elem: HTMLElement, flag: boolean | string): HTMLElement {
    if (typeof flag == "boolean") {
        elem.style["display"] = flag ? "block" : "none";
    } else if (typeof flag == "string") {
        elem.style["display"] = flag;
    }
    return elem;
}

/**
 * Query selector with element required check
 */
export function querySelect(target: HTMLElement, selector: string, required = true): HTMLElement {
    const elem = target.querySelector(selector);
    if (!elem && required) {
        throw new Error(`Component is missing required element: [${selector}] - [${target}]`);
    }
    return elem as HTMLElement;
}

/**
 * Query name selector with element required check
 */
export function queryName(target: HTMLElement, name: string, required = true): HTMLElement {
    return querySelect(target, `[data-elem=${name}]`, required);
}

/**
 */
export function createDomElementFrom(html: string, tagName = "template"): HTMLElement {
    const template = document.createElement(tagName);
    if (html) {
        template.innerHTML = html;
    }
    if (tagName.toLowerCase() == "template") {
        return (template as HTMLTemplateElement).content.firstElementChild as HTMLElement;
    }
    return template;
}

/**
 */
export function toBooleanValue(value: string): boolean {
    if (value && value.toLowerCase().trim() === "true") return true;
    return false;
}

/**
 * Shortcuts for setting event actions
 */
export function onClicked(elem: HTMLElement, action: (evt: MouseEvent) => void) {
    elem.onclick = action;
}

export function onDblClicked(elem: HTMLElement, action: (evt: MouseEvent) => void) {
    elem.ondblclick = action;
}

export function onChange(elem: HTMLElement, action: (evt: Event) => void) {
    elem.onchange = action;
}

export function onInput(elem: HTMLElement, action: (evt: Event) => void) {
    elem.oninput = action;
}

export function onKeyup(elem: HTMLElement, action: (evt: KeyboardEvent) => void) {
    elem.onkeyup = action;
}

export function onKeydown(elem: HTMLElement, action: (evt: KeyboardEvent) => void) {
    elem.onkeydown = action;
}

export function onFocus(elem: HTMLElement, action: (evt: FocusEvent) => void) {
    elem.onfocus = action;
}

/**
 */
class UIDefaultsData {

    attributes = Object.freeze({
        no_text_checks: { autocorrect: "off", autocapitalize: "off", spellcheck: "false" }
    });

    #concat = (base: string, clazz?: string) => base + (clazz ? ` ${clazz}` : "");

    classes = Object.freeze({
        wkv_action_icon: (clazz?: string) => this.#concat("wkv-action-icon", clazz),
        wkv_link_ctrl: (clazz?: string) => this.#concat("wkv-link-ctrl", clazz),
        wkv_label_ctrl: (clazz?: string) => this.#concat("wkv-label-ctrl", clazz),
        wkv_value_ctrl: (clazz?: string) => this.#concat("wkv-value-ctrl", clazz),
        wkv_button_ctrl: (clazz?: string) => this.#concat("wkv-button-ctrl", clazz),
        wkv_radiobutton_ctrl: (clazz?: string) => this.#concat("wkv-radiobutton-ctrl", clazz),
        wkv_checkbox_ctrl: (clazz?: string) => this.#concat("wkv-checkbox-ctrl", clazz),
        wkv_button_icon: (clazz?: string) => this.#concat("wkv-button-icon", clazz),
        wkv_textarea_ctrl: (clazz?: string) => this.#concat("wkv-textarea-ctrl", clazz),
        wkv_list_ctrl: (clazz?: string) => this.#concat("wkv-list-ctrl", clazz),
        textarea_readonly: (clazz?: string) => this.#concat("textarea-readonly", clazz),
        input_readonly: (clazz?: string) => this.#concat("input-readonly", clazz),
        splitter: (clazz?: string) => this.#concat("splitter", clazz),
        hsplit: (clazz?: string) => this.#concat("hsplit", clazz),
        progress_showWorking: (clazz?: string) => this.#concat("progress-showWorking", clazz),
        icon_separator: (clazz?: string) => this.#concat("icon-separator", clazz),
        icon_disabled: (clazz?: string) => this.#concat("icon-disabled", clazz),

        wkv_compset: (clazz?: string) => this.#concat("wkv-compset", clazz),
        wkv_compset_border: (clazz?: string) => this.#concat("wkv-compset-border", clazz),

        wkv_comp: (clazz?: string) => this.#concat("wkv-comp", clazz),
        wkv_rowcomp: (clazz?: string) => this.#concat("wkv-rowcomp", clazz),
        wkv_colcomp: (clazz?: string) => this.#concat("wkv-colcomp", clazz),

    });
}

export const UIDefaults = new UIDefaultsData();

/**
 */
export const KEY = Object.freeze({
    enter: "Enter", isEnter: (evt: KeyboardEvent) => evt.key === KEY.enter,
    escape: "Escape", isEscape: (evt: KeyboardEvent) => evt.key === KEY.escape
});

/**
 */
export class DataList {
    ctrl: HTMLElement;
    listElem: HTMLDataListElement;

    constructor(ctrl: HTMLElement, listElement?: HTMLDataListElement | null) {
        this.ctrl = ctrl;
        this.listElem = listElement ? listElement : document.createElement("datalist");
        this.listElem.id = "data." + ctrl.id;
        this.ctrl.setAttribute("list", this.listElem.id);
    }

    #newOption(value: string) {
        const option = document.createElement("option");
        value = (value.includes("' '") || value === " ") ? " " : value.trim();
        option.id = value;
        option.value = value;
        return option;
    }

    setOptions(values: string[]) {
        let option = null;
        values.forEach(value => {
            option = this.#newOption(value);
            this.listElem.append(option);
        });
    }

    removeOption(id: string) {
        const option = querySelect(this.listElem, `[id="${id}"]`, false);
        if (option) { option.remove(); }
    }

    addOption(id: string) {
        let option = querySelect(this.listElem, `[id="${id}"]`, false);
        if (option === null) {
            option = this.#newOption(id);
            this.listElem.prepend(option);
        }
    }
}

/**
 */
class ElementWrapper {
    elem: HTMLElement;

    constructor(elem: HTMLElement) {
        this.elem = elem;
    }

    class(...clazz: string[]) {
        if (clazz.length === 1 && clazz[0].includes(" ")) {
            clazz = clazz[0].split(/\s+/).filter(Boolean);
        }
        this.elem.classList.add(...clazz);
        return this;
    }

    style(styles: Record<string, string> | string) {

        if (typeof styles === "string") {
            this.elem.style.cssText += ";" + styles;
        } else {
            for (const [key, value] of Object.entries(styles)) {
                const hasPrio = /\s*!important\s*$/i.test(value);

                this.elem.style.setProperty(
                    key,
                    hasPrio ? value.replace(/\s*!important\s*$/i, "") : value,
                    hasPrio ? "important" : ""
                );
            }
        }
        return this;
    }

    attribs(attributes: Record<string, string>) {
        for (const key in attributes) {
            this.elem.setAttribute(key, attributes[key]);
        }
        return this;
    }

    attrib(key:string, value:string) {
        this.elem.setAttribute(key, value);
        return this;
    }

    html(content: string) {
        this.elem.innerHTML = content;
        return this;
    }

    text(content: string) {
        this.elem.innerText = content;
        return this;
    }

    addHtml(content: string) {
        //this.elem.insertAdjacentHTML("beforeend", content);
        const template = document.createElement("template");
        template.innerHTML = content;

        const elements = [...template.content.childNodes].filter(n => n.nodeType === Node.ELEMENT_NODE) as Element[];
        for (const element of elements) {
            this.elem.append(element);
        }
        return this;
    }

    add(newElem: string | HTMLElement, cb?: (newElem: ElementWrapper) => void) {
        let element: HTMLElement;
        if (typeof newElem === "string") {
            element = document.createElement(newElem);
        } else {
            element = newElem;
        }
        if (cb) { cb(new ElementWrapper(element)); }
        this.elem.append(element);
        return this;
    }
    
    onClicked(cb: (evt: Event | null) => void) {
        onClicked(this.elem, cb);
        return this;
    }
}

/**
 */
export function dolem(elem: HTMLElement) {
    return new ElementWrapper(elem)
}

/**
 */
export function collectUIElementsFrom(target: HTMLElement, cb: (key: string, elem: HTMLElement) => void, dataName: string = 'data-elem') {
    target.querySelectorAll(`[${dataName}]`).forEach((elem) => {
        const key = elem.getAttribute(dataName);
        if (key) {
            cb(key, elem as HTMLElement);
        }
    });
}
