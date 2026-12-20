/* Authored by iqbserve.de */

import { Logger } from 'core/logging.mjs';
import { WorkView } from 'core/view-classes.mjs';
import { typeUtil } from 'core/tools.mjs';
import { WorkbenchViewManager } from 'core/view-manager.mjs';
import { WbProperties } from 'config/wbapp-properties.mjs';
import { NavItemDef, WbAppConfig } from 'config/wbapp-config.mjs';

/* Types */
import type { DynamicFunction } from 'types/commons';


export class FeatureConfig {
    name: string;
    function!: DynamicFunction;
    sidebarItemDef: NavItemDef | undefined;

    constructor(name: string) {
        this.name = name;
    }

    setFunction(func: DynamicFunction) {
        this.function = func;
        return this;
    }
    setSidebarItem(itemDef: NavItemDef) {
        if (itemDef instanceof NavItemDef) {
            this.sidebarItemDef = itemDef;
        } else {
            this.sidebarItemDef = NavItemDef.newFrom(itemDef);
        }
        this.sidebarItemDef.feature = this.name;
        return this;
    }
}

/**
 * The module holds all features of the app
 * as internal Dynamic Functions registered via addFeature()
 */

// feature registry object
const applicationFeatures: Record<string, FeatureConfig> = {};

/**
 * <pre>
 * Initializes the extension features by importing the interface module (wb-extension-features.mts)
 * and calling its customization function.
 * </pre>
 */
export function initExtensionFeatures(config: WbAppConfig, cb: () => void) {
    let moduleName = "/app/" + WbProperties.extensionFeaturesModule();
    import(moduleName).then((module) => {
        applyExtensionFeatures(config);
        if (module && module.doCustomization) {
            module.doCustomization(config);
        }
        cb();
    });
}

/**
 * Feature registration/definition function
 */
export function addFeature(name: string, featureFunc?: DynamicFunction) {
    if (applicationFeatures[name]) {
        throw new Error(`Feature [${name}] already exists`);
    }
    const featureConfig = new FeatureConfig(name);
    if (featureFunc) {
        featureConfig.setFunction(featureFunc);
    }
    applicationFeatures[name] = featureConfig;

    return featureConfig;
}

/**
 * Features are invoked/called by using the callFeature() function
 */
export function callFeature(name: string, viewManager: WorkbenchViewManager) {
    if (applicationFeatures[name]) {
        const feature = applicationFeatures[name].function;
        feature.invoke((retValArg: unknown) => {
            if (retValArg instanceof WorkView) {
                viewManager.openView(retValArg);
            } else if (typeUtil.isFunction(retValArg)) {
                (retValArg as () => void)();
            } else {
                Logger.warn(`Call to feature [${name}] returned unexpected value [${retValArg}]`)
            }
        });
    } else {
        Logger.warn(`Call to unknown feature [${name}]`)
    }
}

/**
 * Applies the extension features to the app configuration.
 */
function applyExtensionFeatures(appConfig: WbAppConfig) {
    const includeFilter = new RegExp(WbProperties.getFeatureIncludeFilter());
    const excludeFilter = new RegExp(WbProperties.getFeatureExcludeFilter());

    for (const featureName in applicationFeatures) {
        const config = applicationFeatures[featureName];
        
        if (config.sidebarItemDef) {
            const itemDef = config.sidebarItemDef;
            let topicDef = appConfig.getTopicList().find((def) => def.topic === itemDef.topic);

            if (includeFilter.test(itemDef.feature) && !excludeFilter.test(itemDef.feature)) {
                if (topicDef) {
                    topicDef.items.push(itemDef);
                } else {
                    topicDef = new NavItemDef();
                    topicDef.topic = itemDef.topic;
                    topicDef.icon = itemDef.icon || appConfig.getTopicIcon(itemDef.topic);
                    topicDef.items.push(itemDef);
                    appConfig.getTopicList().push(topicDef);
                }
            }
        }
    }
}


