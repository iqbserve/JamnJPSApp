/* Authored by iqbserve.de */

import { Logger } from 'core/logging.mjs';
import { LazyFunction, checkUrlAvailable, BackendServerUrl, decodeRequestParameter } from 'core/tools.mjs';
import { SplitBarHandler } from 'core/view-classes.mjs';
import { WorkbenchViewManager } from 'core/view-manager.mjs';
import { WebSocketConnection, type WsoMessageListener } from 'core/websocket.mjs';
import { WsoCommonMessage } from 'app/core/data-classes.mjs';
import { NotificationHandler, Notification, type NotificationListener } from 'core/notification.mjs';
import { WbProperties, Links } from 'config/wbapp-properties.mjs';
import { WbAppConfig } from 'config/wbapp-config.mjs';
import * as WbAppConfigCustomizer from 'config/wbapp-config-customizer.mjs';

import * as Webapi from 'app/core/webapi.mjs';
import * as Icons from 'core/icons.mjs';
import { registerUIWebComponents, WbTitlebar, WbStatusline, WbSidebar } from 'app/core/uicomponents.mjs';
import { onClicked, setVisibility, setDisplay, dolem } from 'core/uitools.mjs';
import { addFeature, callFeature, initExtensionFeatures } from 'app/wb-features.mjs';

/* Types */
import type { JSClass, SimpleProperties, ESModule, UserProfile, DialogMessage, ExtendedProperties } from 'types/commons';
import type { KeycloakIFace } from 'types/keycloak-provider';

registerUIWebComponents();


/**
 * The workbench module implements the entry point of the SPA Application.
 */

let appConfig: WbAppConfig;
let systemInfo: SimpleProperties = {};

let rootElement: HTMLElement | null;

let titlebar: WbTitlebar;
let sidebar: WbSidebar;
let statusline: WbStatusline;

let viewManager: WorkbenchViewManager;
let webSocket: WebSocketConnection;
let authProvider: AuthenticationProvider;

const notificationHandler = new NotificationHandler();

/**
 * Application installation function
 */
export function installApp(rootId: string) {
	rootId = rootId || (WbStartUtility ? WbStartUtility.appRootId : "unknown");
	rootElement = document.getElementById(rootId);
	return {
		build: function () {
			document.addEventListener("DOMContentLoaded", startApp);
		}
	};
};

/**
 * The workbench public function interface
 */
export const WorkbenchInterface = Object.freeze({

	confirm: (msg: DialogMessage, cb: (value: boolean) => void) => {
		viewManager.promptConfirmation(msg, cb);
	},

	sendWsoMessage: (wsoMsg: WsoCommonMessage, afterSentCb?: () => void) => {
		return webSocket.sendMessage(wsoMsg, afterSentCb);
	},

	addWsoMessageListener: (cb: WsoMessageListener) => {
		webSocket.addMessageListener(cb);
	},

	statusLineInfo: (info: string) => {
		statusline.setInfoText(info);
	},

	titleInfo: (info: string) => {
		titlebar.setTitleText(info);
	},

	subscribeForNotification: (cb: NotificationListener) => {
		return notificationHandler.subscribe(cb);
	},

	unsubscribeNotification: (cb: NotificationListener) => {
		notificationHandler.unsubscribe(cb);
	},

	publish: (notification: Notification) => {
		notificationHandler.publish(notification);
	},

	getAuthorizationToken: async () => {
		if (authProvider) {
			return await authProvider.getToken();
		}
		return null;
	}
});

/**
 */
export function processSystemLogin() {
	if (authProvider) {
		if (authProvider.isLoggedIn()) {
			WorkbenchInterface.confirm({
				message: "<b>Log Off</b><br>Do you want to Log Off from the Server System?"
			}, (value) => value ? authProvider.doLogOff() : null);
		} else {
			authProvider.doLogIn();
		}
	}
}

/**
 * this is called after document load but before getting visible
 */
function startApp() {

	const params = decodeRequestParameter(window.location.href);
	const configName = params.has("config") ? params.get("config") : "demo";

	initAuthentication((authenticated) => {
		Webapi.doGET<string>(`${Webapi.service_get_wbappconfiguration}?name=${configName}`).then((config) => {
			initAndApplyConfig(config, authenticated);
			initApplicationFeatures();
			initExtensionFeatures(appConfig, () => {

				viewManager = new WorkbenchViewManager(document.getElementById("app-workarea") as HTMLElement);

				initWebSocket();
				createUI();

				authProvider.notify();

				setVisibility(rootElement as HTMLElement, true);
				sidebar.getItem(WbProperties.autoStartFeature())?.click();

				document.documentElement.style.cursor = "default";

				WbStartUtility?.close();
				Logger.info(`Workbench App started [${configName}]`);
			});
		})
	});
}

/**
 * Create and register the native provided application features.
 */
function initApplicationFeatures() {
	addFeature("systemLogin", new LazyFunction("app/workbench.mjs", "processSystemLogin").setReturnFunctionMode());

	addFeature("systemInfos", new LazyFunction("features/system-infos.mjs", "getView"));

	addFeature("toolsJSPlayground", new LazyFunction('features/js-playground.mjs', "getView"));
}

/**
 */
function initAuthentication(appStartCb: (authenticated: boolean) => void) {
	authProvider = new AuthenticationProvider(WbProperties.getAuthenticationConfig());
	WorkbenchInterface.subscribeForNotification((msg: Notification) => {
		if (msg.type === "authentication") {
			applyLoginState();
		}
	});

	if (WbProperties.isWebAuthenticationEnabled()) {
		import(authProvider.getConfig().module as string)
			.then((module) => {
				authProvider.setupProviderModule(module);
				authProvider.connect(appStartCb);
			});
	} else {
		appStartCb(false);
	}
}

/**
 */
function initAndApplyConfig(configJson: string, authenticated = false) {
	appConfig = new WbAppConfig(configJson);

	//define the default app topic icons
	appConfig.setTopicIcon("System", "gi_system");
	appConfig.setTopicIcon("Tools", "tools");
	appConfig.setTopicIcon("Server Commands", "command");

	//extend the app configuration with custom definitions if an extender is available
	WbAppConfigCustomizer["doCustomization"]?.(appConfig);

	appConfig.buildTopicList();

	//apply the config to the application
	if (authenticated) {
		appConfig.getProperties().showIntro = false;
	}

	if (appConfig.getProperties()) {
		WbProperties.apply(appConfig.getProperties());
	}
	if (appConfig.getSystemInfo()) {
		WbProperties.applyGroup("systemInfo", appConfig.getSystemInfo());
		systemInfo = appConfig.getSystemInfo();
	}

	Links.projectRepo.href = systemInfo["project.url"];
	Links.projectReadmeLink.href = systemInfo["project.readme.url"];

}

/**
 */
function applyLoginState() {
	const workIcon = sidebar.getWorkPanelIcon("systemLogin");
	const sbarItem = sidebar.getItem("systemLogin");

	if (!workIcon) { return; }

	if (authProvider?.isAvailable()) {
		const authenticated = authProvider.isAuthenticated;
		const icon = workIcon;

		authProvider.getUserProfile((profile) => {
			const userProfile = profile;
			const userName = userProfile?.username || 'unknown';
			if (authenticated) {
				workIcon.switch({ flag: authenticated });

				icon.style.color = "green";
				icon.title = `Log Off [ ${userName} ]`;
				if (sbarItem) {
					sbarItem.innerHTML = `Log Off`;
					sbarItem.title = `Log Off [ ${userName} ]`;
				}
			} else {
				workIcon.switch({ flag: authenticated });

				icon.style.color = "";
				icon.title = "Login";
				if (sbarItem) {
					sbarItem.innerHTML = "Login";
				}
			}
		});
	} else {
		const hint = WbProperties.get("noLoginHint", "Login NOT available");
		workIcon.classList.add("item-disabled");
		workIcon.title = hint;
		if (sbarItem) {
			sbarItem.classList.add("item-disabled");
			sbarItem.title = hint;
		}
	}
}

/**
 */
function initWebSocket() {
	webSocket = new WebSocketConnection({
		hostUrl: BackendServerUrl(WbProperties.webSocketUrlRoot())
	}).connect();
}

/**
 */
function createUI() {

	titlebar = (document.getElementById("app-titlebar") as WbTitlebar)
		.setStepViewsUpAction(() => { viewManager.stepViewsUp(); }, "Backward step through views")
		.setStepViewsDownAction(() => { viewManager.stepViewsDown(); }, "Forward step through views");
	dolem(titlebar.logoLink).attrib({...Links.homePage});
	dolem(titlebar.logoImg).attrib({"src": "assets/workbench-logo.png"});

	statusline = (document.getElementById("app-statusline") as WbStatusline);
	dolem(statusline.imprintLink).attrib({...Links.imprint});
	dolem(statusline.projectLink).attrib({...Links.projectRepo});

	createSidebar();
	createIntroBox();

	WorkbenchInterface.titleInfo(`Tiny Demo - V.${systemInfo.version}`);
}

/**
 */
function createSidebar() {

	sidebar = (document.getElementById("app-sidebar") as WbSidebar)
		.setTopicDefs(appConfig.getTopicList())
		.setWorkItemDefs(appConfig.getWorkpanelItems())
		.setItemAction((featureName) => {
			callFeature(featureName, viewManager);
		})
		.build();

	new SplitBarHandler(document.getElementById("app-sidebar-splitter") as HTMLElement)
		.setCompBefore(sidebar)
		.setCompAfter(document.getElementById("app-workarea") as HTMLElement)
		.setBarrierActionBefore((splitter, val) => {
			//sidebar width < x - collaps it
			if (val < 100) {
				splitter.stop();
				sidebar.toggleCollapse();
				return true; //barrier hit
			}
			return false; //barrier NOT hit
		})
		.build();
}

/**
 */
function createIntroBox() {

	const intro = document.getElementById("app-intro-overlay") as HTMLElement;

	if (!WbProperties.showIntro()) {
		setDisplay(intro, false);
		return;
	};

	onClicked(intro, (evt) => {
		setDisplay(evt.currentTarget as HTMLElement, false);
	});

	(document.getElementById("app-intro-content") as HTMLElement).innerHTML = `
		<span style="padding: 20px;">
			<h1 style="color: var(--isa-title-grayblue)">Welcome to<br>Jamn Workbench</h1>
			<span style="font-size: 18px;">
				<p>an example of using a pure Java-SE Microservice<br>together with plain Html5 and JavaScript<br></p>
				<p style="margin-bottom: 5px;">to build easily extendable 
					<a class="${Icons.github("class")}" style="color: var(--isa-title-blue);"
						title="Jamn All-In-One MicroService" target="${Links.projectReadmeLink.target}" href="${Links.projectReadmeLink.href}">
						<span style="margin-left: 5px;">All-in-One</span>
					</a>
					<span>RIA/SPA Apps</span>
				</p>
				<a style="font-size: 10px; color: var(--isa-title-blue);" 
			    	href="${systemInfo["author.url"]}" title="${systemInfo.author}" target="iqbhome">${systemInfo.author}
				</a>
			</span>
		</span>

		<span>
			<img src="assets/intro.png" alt="Intro" style="width: 100%; height: 100%;">
		</span>
	`;
}

/**
 */
class AuthenticationProvider {
	module!: ESModule;
	instance!: KeycloakIFace;
	userProfile!: UserProfile;

	isAuthenticated: boolean = false;
	timerId: number | null = null;

	#config: ExtendedProperties;

	constructor(config: ExtendedProperties = {}) {
		this.#config = { ...{ notifyingEnabled: true }, ...config };
	}

	getConfig() {
		return this.#config;
	}

	setupProviderModule(module: ESModule) {
		this.module = module;
	}

	setNotifyingEnabled(flag: boolean) {
		this.#config.notifyingEnabled = flag;
	}

	notify() {
		if (this.#config.notifyingEnabled) {
			const msg = new Notification("authentication", { authenticated: this.isAuthenticated });
			WorkbenchInterface.publish(msg);
		}
	}

	connect(cb: (authenticated: boolean) => void) {
		if (this.instance == null) {
			checkUrlAvailable(this.#config.serverUrl as string, (available) => {
				if (available) {
					const provider = this.module.default as JSClass;
					this.instance = new provider({
						url: this.#config.serverUrl,
						realm: this.#config.realm,
						clientId: this.#config.clientId
					}) as KeycloakIFace;

					this.instance.init({
						onLoad: this.#config.onLoad,
						checkLoginIframe: this.#config.checkLoginIframe
					}).then((authenticated) => {
						this.isAuthenticated = authenticated;
						if (this.#config.tokenRefreshInterval) {
							this.createTokenRefreshTimer();
						}
						Logger.info(`AuthenticationProvider connected [${this.timerId}]`);
						cb(authenticated);
					});
				} else {
					this.isAuthenticated = false;
					Logger.warn(`Authentication Server NOT available [${this.#config.serverUrl}]`);
					cb(false);
				}
			});
		}
	}

	createTokenRefreshTimer() {
		if (this.#config.tokenRefreshInterval) {
			this.timerId = setInterval(() => {
				if (this.isLoggedIn()) {
					try {
						this.instance.updateToken(30);
					} catch (e) {
						Logger.error(e);
						this.deleteTokenRefreshTimer();
					}
				}
			}, this.#config.tokenRefreshInterval as number);
		}
	}

	deleteTokenRefreshTimer() {
		clearInterval(this.timerId ?? undefined);
		this.timerId = null;
	}

	getUserProfile(cb: (profile: UserProfile | null) => void) {
		if (this.isLoggedIn()) {
			if (this.userProfile) {
				cb(this.userProfile);
			} else {
				this.instance.loadUserProfile().then((profile) => {
					this.userProfile = profile as UserProfile;
					cb(this.userProfile);
				}).catch(() => {
					Logger.error("Failed to load user profile");
				});
			}
		} else {
			cb(null);
		}
	}

	async getToken() {
		let token = "";
		if (this.isLoggedIn()) {
			await this.instance.updateToken(30);
			token = this.instance.token;
		}
		return token;
	}

	async doLogIn() {
		if (this.instance && !this.isLoggedIn()) {
			this.isAuthenticated = this.instance.login();
		}
		this.notify();
	}

	doLogOff() {
		this.deleteTokenRefreshTimer();
		this.instance?.logout();
		this.isAuthenticated = false;
		this.notify();
	}

	isLoggedIn() {
		return this.isAuthenticated;
	}

	isAvailable() {
		return !!this.instance;
	}
}

