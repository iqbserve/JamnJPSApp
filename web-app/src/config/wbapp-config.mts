/* Authored by iqbserve.de */

import type { ExtendedProperties, SimpleProperties } from "types/commons";

/**
 * General class for navigation item definitions. Used e.g. for building the app sidebar.
 */
export class NavItemDef {
    static newFrom(sourceObj: unknown): NavItemDef {
        const def = Object.assign(new NavItemDef(), sourceObj);
        if(def.items && def.items.length > 0) {
            def.items = def.items.map(item => NavItemDef.newFrom(item));
        }
        return def;
    }

    id: string = "";
    topic: string = "";
    icon: string = "";
    item: string = "";
    feature: string = "";
    items: NavItemDef[] = [];
}

/**
 * A simple config class.
 */
export class WbAppConfig {

    #properties: ExtendedProperties = {};
    #systemInfo: SimpleProperties = {};
    #topicList: NavItemDef[] = [];
    #workpanelItems: NavItemDef[] = [];
    #topicIcons: SimpleProperties = {};

    constructor(json: string) {
        const config = JSON.parse(json);
        this.#properties = config.properties;
        this.#systemInfo = config.systemInfo;
        this.#topicList = WbAppConfig.#upcastToNavDef(config.topicList);
        this.#workpanelItems = WbAppConfig.#upcastToNavDef(config.workpanelItems);
    }

    static #upcastToNavDef(entryList: NavItemDef[]): NavItemDef[] {
        return entryList.map(entry => NavItemDef.newFrom(entry));
    }

    getProperties() {
        return this.#properties;
    }

    getTopicList() {
        return this.#topicList;
    }

    getWorkpanelItems() {
        return this.#workpanelItems;
    }

    getSystemInfo() {
        return this.#systemInfo;
    }

    getTopicIcon(topic: string): string {
        return this.#topicIcons[topic] || "";
    }

    setTopicIcon(topic: string, icon: string) {
        this.#topicIcons[topic] = icon;
        return this;
    }

    build() {
        this.#topicList.forEach(def => {
            if (!def.icon || def.icon === "") {
                def.icon = this.getTopicIcon(def.topic);
            }
        });
        return this;
    }
}