/* Authored by iqbserve.de */

import { ExtendedProperties } from "types/commons";

/**
 * A simple properties class for global app values.
 * see also JPSWebAppConfigSupplier.java for backend support
 */
class Properties {

    #entries: Record<string, string | number | boolean | Record<string, string | number | boolean>> = {
        showIntro: true,
        autoStartFeature: "",
        logLevel: 0,
        webServiceUrlRoot: "/webapi",
        webSocketUrlRoot: "/wsoapi",
        webBackendServerUrl: "",
        webAuthenticationEnabled: false,
        extensionFeaturesModule: "wb-extension-features.mjs",
        //include all features by default
        featureIncludeFilter: "^.+$",
        //exclude no features by default
        featureExcludeFilter: "^$",

        systemInfo: {},
        vcUrls: {
            loader: "https://cdn.jsdelivr.net/npm/monaco-editor@0.55.1/min/vs/loader.js",
            config: "https://cdn.jsdelivr.net/npm/monaco-editor@0.55.1/min/vs"
        },

        authenticationConfig: {
            module: '/assets/js/keycloak.js',
            serverUrl: 'http://localhost:9595',
            realm: 'jamn',
            clientId: 'jps-client',
            onLoad: 'check-sso', //'check-sso' 'login-required'
            checkLoginIframe: false, // Optional: Turn off iframe check if 3rd party cookie issues
            tokenRefreshInterval: 4 * 60 * 1000 // every 4 minutes
        },
    };

    get(key: string, defaultVal: any = null) {
        const value = this.#entries[key];
        if (value === true || value === false) { return value; }
        return this.#entries[key] || defaultVal;
    }

    apply(values: object) {
        this.#entries = { ...this.#entries, ...values };
    }

    applyGroup(name: string, values: object) {
        const current = this.#entries[name];
        const typedValues = values as Record<string, string | number | boolean>;
        if (!current || typeof current !== 'object') {
            this.#entries[name] = typedValues;
        } else {
            this.#entries[name] = { ...current, ...typedValues };
        }
    }

    showIntro() {
        return this.get("showIntro", true);
    }
    autoStartFeature() {
        return this.get("autoStartFeature", "");
    }
    webServiceUrlRoot() {
        return this.get("webServiceUrlRoot", "/webapi");
    }
    webSocketUrlRoot() {
        return this.get("webSocketUrlRoot", "/wsoapi");
    }
    webBackendServerUrl(defaultVal: string | null = null) {
        return this.get("webBackendServerUrl", defaultVal);
    }
    extensionFeaturesModule() {
        return this.get("extensionFeaturesModule", "/app/wb-extension-features.mjs");
    }
    getFeatureIncludeFilter() {
        return this.get("featureIncludeFilter", "^.+$");
    }
    getFeatureExcludeFilter() {
        return this.get("featureExcludeFilter", "^$");
    }
    isWebAuthenticationEnabled() {
        return this.get("webAuthenticationEnabled", false);
    }

    getAuthenticationConfig(): ExtendedProperties {
        return this.get("authenticationConfig", {});
    }

    getLoggingProperties(): ExtendedProperties {
        const pick = ["logLevel"];
        return Object.fromEntries(
            pick.map(key => [key, this.#entries[key]])
        ) as ExtendedProperties;
    }

}

export const WbProperties = new Properties();


/**
 * Link definitions.
 */
type LinkAttributes = {
    href: string;
    target?: string;
    title?: string;
}

export class LinkDef {
    href: string;
    target?: string;
    title?: string;

    constructor(attributes: LinkAttributes) {
        this.href = attributes.href;
        this.target = attributes.target;
        this.title = attributes.title;
    }

    tagAttributes() : string{
        return `
            href="${this.href}" target="${this.target || ''}" title="${this.title || ''}"
        `;
    }
}

function newLinkConstant(attributes: LinkAttributes): LinkDef {
    return new LinkDef(attributes);
}

/**
 * The actual link constant definitions.
 */
export const Links = Object.freeze({
    homePage: newLinkConstant({ href: "https://iqbserve.de", target: "iqbhome", title: "IQB Services" }),
    imprint: newLinkConstant({ href: "https://iqbserve.de/?page=impressum", target: "iqbhome", title: "Impressum" }),
    projectRepo: newLinkConstant({ href: "", target: "gitrepo", title: "GitHub Project Repository" }),
    projectReadmeLink: newLinkConstant({ href: "", target: "gitrepo", title: "Project README" }),
    artifactRepo: newLinkConstant({ href: "https://devrepo.iqbserve.de", target: "iqbhome", title: "Demo Artifact Repository" }),
    downloadLink: newLinkConstant({ href: "https://devrepo.iqbserve.de/iqb/distribution/jamn-JPSApp-0.0.1-SNAPSHOT.zip", target: "iqbhome", title: "Download Zip Distribution" }),
    DBConnectionExtension: newLinkConstant({ href: "https://github.com/iqbserve/JamnJPSApp/blob/master/sample/dbconnections-extension/src/main/java/iqb/jps/sample/DBConnectionExtension.java", target: "gitrepo", title: "Database Connection Extension" })
});
