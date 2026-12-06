/* Authored by iqbserve.de */

import { Logger } from 'core/logging.mjs';
import { NL, newSimpleId, FileDataReader, BackendServerUrl, OriginServerUrl } from 'core/tools.mjs';
import { WorkView, ViewDialog, SplitBarHandler, AttachmentHandler } from 'core/view-classes.mjs';
import * as Webapi from 'app/core/webapi.mjs';
import * as Icons from 'core/icons.mjs';

import { WorkbenchInterface as WbApp } from 'app/workbench.mjs';
import { WbProperties } from 'config/wbapp-properties.mjs';
import { DataFile } from 'app/core/data-classes.mjs';

import { dolem, createDomElementFrom, querySelect, UIDefaults, onClicked, onChange, newUId, collectUIElementsFrom } from 'app/core/uitools.mjs';
import { ActionIcon, ButtonComp, CheckBoxComp, ComboboxComp, IconbarComp, RadioButtonComp, TextareaComp } from 'app/core/uicomponents.mjs';


function playgroundUrl(dest: string) {
	return BackendServerUrl(`/vres/playground/${dest}`);
}

//minimal shape for the parts of the dynamically-loaded Monaco editor instance that are used here
interface MonacoEditorLike {
	addCommand(keybinding: number, handler: () => void): void;
	trigger(source: string, handlerId: string, payload: unknown): void;
	setValue(value: string): void;
	getValue(): string;
}

const CodeEditor: {
	instance: MonacoEditorLike | null;
	defaultLanguage: string;
	theme: string;
	languageConfigs: Record<string, { comments: { lineComment: string, blockComment: string[] } }>;
	keyBindings: { key: (keymod: unknown, keycode: unknown) => number, command: string }[];
} = {
	instance: null,

	defaultLanguage: "javascript",
	theme: "vs-dark", // Options: 'vs', 'vs-dark', 'hc-black'

	languageConfigs: {
		javascript: {
			comments: {
				lineComment: '//',
				blockComment: ['/*', '*/'],
			}
		}
	},

	keyBindings: [
		//{ key: (keymod, keycode) => { return keymod.CtrlCmd | keycode.KeyC }, command: "editor.action.commentLine" }
	]
};

/**
 */
class PlaygroundView extends WorkView {

	refId!: string;

	scriptFileReader!: FileDataReader;
	attachmentFileReader!: FileDataReader;
	attachmentHandler!: AttachmentHandler;

	scriptDataFile: DataFile | null = null;
	lastRequest: PlaygroundRequest | null = null;

	rbSnippetMode!: RadioButtonComp;
	rbModuleMode!: RadioButtonComp;
	cbKeep!: CheckBoxComp;
	tfRunMethod!: ComboboxComp;
	runIconbar!: IconbarComp;
	iconScriptSource!: ActionIcon;
	pbRun!: ButtonComp;
	editorContainer!: HTMLElement;

	sidePanelContent!: HTMLElement;
	taArgs!: TextareaComp;
	taOutput!: TextareaComp;
	previewDialog!: PreviewDialog;
	iconPreview!: ActionIcon;
	ulAttachments!: HTMLUListElement;

	constructor(viewId: string) {
		super(viewId);
	}

	initialize() {
		super.initialize();
		this.setTitle("");

		this.refId = newSimpleId();
		PlainJSContext.refId = this.refId;

		this.viewMenu.addItem("Open as Standalone window", () => {
			const url = OriginServerUrl(`/workbench.html?config=playground`);
			window.open(url, "jamn-workbench", "resizable=yes");
		}, { separator: "top" });

		this.createUI();

		this.attachmentHandler = new AttachmentHandler(this.ulAttachments);
		this.attachmentFileReader = new FileDataReader("text/*, .json, .txt", (dataFile: DataFile) => {
			this.attachmentHandler.addData(dataFile);
		});

		this.scriptFileReader = new FileDataReader(".js, .mjs", (dataFile: DataFile) => {
			this.setScript(dataFile);
		});

		this.isInitialized = true;
		this.setVisible(true);

		this.previewDialog = new PreviewDialog(this.viewElement);
		this.previewDialog.listener.push((dlg: ViewDialog) => { this.onPreview(dlg) });
	}

	setTitle(titleInfo: string) {
		const title = `JavaScript Playground - [ ${titleInfo} ]`;
		super.setTitle(title);
	}

	/** START UI *****************************************************************/
	/**
	 */
	createUI() {

		const workarea = this.viewWorkarea;
		const cls = UIDefaults.classes;
		const lb_style = "min-width: 80px; max-width: 80px; width: 80px;";
		const modeGroup = "js-mode-group";

		dolem(workarea).style({ "flex-direction": "column", "gap": "10px" }).addHtml(`
			<span class="${cls.wkv_rowcomp()}">
				<labeltext class="${cls.wkv_label_ctrl()}" style="${lb_style}">Options:</labeltext>
				<radio-button-comp data-elem="rbSnippetMode" label="Snippet mode" group="${modeGroup}"></radio-button-comp>
				<span style="height: 20px; padding-left: 10px; margin-right: 10px; border-right: 1px solid var(--border-gray);"></span>
				<radio-button-comp data-elem="rbModuleMode" label="Module mode" group="${modeGroup}"></radio-button-comp>
				<check-box-comp data-elem="cbKeep" label="Debug keep"></check-box-comp>
			</span>

			<span class="${cls.wkv_rowcomp()}" style="gap: 15px;">
				<button-comp data-elem="pbRun" iconname="${Icons.run()}" text="editor code" title="Run editor script code">
					<label style="${lb_style}">Run:</label>
				</button-comp>
				<combobox-comp data-elem=tfRunMethod options="main, run, default, ' '">					
					<input style="width: 150px;" placeholder="method: main, run, ... etc." title="Method to be called for running the Module" />
				</combobox-comp>

				<iconbar-comp data-elem="runIconbar" style="gap: 15px;">
					<a-icon iconname="${Icons.filetypeJS()}" title="Open/load a local JavaScript File (*.js, *.mjs) ..." style="font-size: 24px; margin-right: 10px;"></a-icon>
					<a-icon iconname="${Icons.save()}" title="Save current editor code to file ..."></a-icon>
					<a-icon iconname="${Icons.clipboardAdd()}" title="Copy code to clipboard"></a-icon>
					<span style="height: 20px; padding-left: 10px; margin-right: 10px; border-right: 1px solid var(--border-gray);"></span>
					<a-icon iconname="${Icons.pencilNew()}" title="New script - Clear/Delete entire editor content"></a-icon>
				</iconbar-comp>
			</span>

			<span data-elem="editorArea" class="${cls.wkv_colcomp()}" style="border: 1px solid var(--border-gray); overflow-x: auto;">
				<div data-elem="editorContainer" style="width: 100%; height: 300px; min-height: 200px;"></div>
				<div data-elem="editorSplitter" class="${cls.splitter(cls.hsplit())}" style="width: 100%; border-bottom: 2px solid var(--border-gray)"></div>
			</span>

			<style>
				[data-elem="editorArea"]:hover {
					border: 1px solid var(--wkv-ctrl-border-focus) !important;
				}
			</style>

		`);

		collectUIElementsFrom(workarea, (key, elem) => {
			if (this.hasOwnProperty(key)) {
				this[key] = elem;
			}
		});

		this.iconScriptSource = this.runIconbar.getIcon(Icons.filetypeJS());

		this.pbRun.setAction(() => { this.runCurrentCode() });

		onChange(this.rbSnippetMode, () => { this.onModeChange() });
		onChange(this.rbModuleMode, () => { this.onModeChange() });
		this.rbSnippetMode.setValue("true");

		onClicked(this.runIconbar.getIcon(Icons.filetypeJS()), () => { this.scriptFileReader.chooseFile() });
		onClicked(this.runIconbar.getIcon(Icons.save()), () => { this.saveEditorCode() });
		onClicked(this.runIconbar.getIcon(Icons.clipboardAdd()), () => { this.copyEditorCodeToClipboard() });
		onClicked(this.runIconbar.getIcon(Icons.pencilNew()), () => { this.askForCodeClearing() });

		const splitter = querySelect(workarea, "[data-elem=editorSplitter]") as HTMLElement;
		new SplitBarHandler(splitter)
			.setCompBefore(this.editorContainer)
			.setToHorizontalOrientation()
			.build();


		this.createEditor(this.editorContainer);
		this.createSidePanel();
	}

	/**
	 */
	createSidePanel() {
		this.installSidePanel().setWidth("350px");
		//show it opened
		this.toggleSidePanel();

		const cls = UIDefaults.classes;
		const sidepanelContentId = newUId("sidepanel-main-");

		this.sidePanelContent = createDomElementFrom(`<div id="${sidepanelContentId}" class="${cls.wkv_colcomp()}"></div>`);

		dolem(this.sidePanelContent).addHtml(`
				<iconbar-comp data-elem="iconbarSidepanel" style="flex-direction: row-reverse; height: 20px; padding-right: 10px; overflow: hidden; border-bottom: 1px solid var(--border-gray)">
					<a-icon iconname="${Icons.eye()}" title="Show/Hide Preview panel"></a-icon>
				</iconbar-comp>

				<div data-elem="sidepanelTopArea" class="${cls.wkv_colcomp()}" style="margin: 5px; gap: 10px; overflow: hidden;">
					<textarea-comp data-elem="taArgs" placeholder="<no args>" style="flex-direction: column; align-items: start; gap: 5px;">
						<label>Args:</label>
						<textarea class="panel-textarea"></textarea>
					</textarea-comp>
					<span class="${cls.wkv_rowcomp()}">
						<label-text class="${cls.wkv_label_ctrl()}">Attachments:</label-text>
						<iconbar-comp data-elem="iconbarAttachments" style="gap: 10px;">
							<a-icon iconname="${Icons.trash()}" title="Add attachment"></a-icon>
							<a-icon iconname="${Icons.plusNew()}" title="Remove attachment"></a-icon>
						</iconbar-comp>
					</span>
					<ul data-elem="ulAttachments" class="${cls.wkv_list_ctrl()}" style="margin: 0px; padding: 10px;"></ul>
				</div>
				
				<div data-elem="sidepanelSplitter" class="${cls.splitter(cls.hsplit())}" style="width: 100%; margin-top: 10px; margin-bottom: 10px; border-top: 2px solid var(--border-gray);"></div>
				
				<div data-elem="sidepanelBottomArea" class="${cls.wkv_colcomp()}" style="margin: 5px; gap: 10px;">
					<span class="${cls.wkv_rowcomp()}">
						<label-text class="${cls.wkv_label_ctrl()}">Output:</label-text>
						<iconbar-comp data-elem="iconbarOutput" style="gap: 10px;">
							<a-icon iconname="${Icons.trash()}" title="Clear output"></a-icon>
							<a-icon iconname="${Icons.clipboardAdd()}" title="Copy output to clipboard"></a-icon>
							<a-icon iconname="${Icons.save()}" title="Save output to a file"></a-icon>
						</iconbar-comp>
					</span>					
					<textarea-comp data-elem="taOutput">
						<label style="display: none;"></label>
						<textarea class="panel-textarea" style="height: 200px;"></textarea>
					</textarea-comp>
				</div>

			<style>

				@scope (#${sidepanelContentId}) {
					label, label-text {
						width: 80px;
					}
					.panel-textarea {
						box-sizing: border-box; 
						resize: vertical;
						font-size: 12px;
						font-family: var(--console-font);
					}
				}
			</style>
			`
		);

		this.sidePanel?.setViewElement(this.sidePanelContent);

		collectUIElementsFrom(this.sidePanelContent, (key, elem) => {
			if (this.hasOwnProperty(key)) {
				this[key] = elem;
			}
		});

		const iconbarSidepanel = querySelect(this.sidePanelContent, "[data-elem=iconbarSidepanel]") as IconbarComp;
		const iconbarAttachments = querySelect(this.sidePanelContent, "[data-elem=iconbarAttachments]") as IconbarComp;
		const iconbarOutput = querySelect(this.sidePanelContent, "[data-elem=iconbarOutput]") as IconbarComp;

		this.iconPreview = iconbarSidepanel.getIcon(Icons.eye());
		onClicked(this.iconPreview, () => this.togglePreview());

		onClicked(iconbarAttachments.getIcon(Icons.plusNew()), () => { this.attachmentFileReader.chooseFile() });
		onClicked(iconbarAttachments.getIcon(Icons.trash()), () => { this.attachmentHandler.removeAllData() });

		onClicked(iconbarOutput.getIcon(Icons.save()), () => { this.saveOutput(); });
		onClicked(iconbarOutput.getIcon(Icons.clipboardAdd()), () => { this.copyOutputToClipboard(); });
		onClicked(iconbarOutput.getIcon(Icons.trash()), () => { this.clearOutput(); });

		new SplitBarHandler(querySelect(this.sidePanelContent, "[data-elem=sidepanelSplitter]"))
			.setCompBefore(querySelect(this.sidePanelContent, "[data-elem=sidepanelTopArea]"))
			.setCompAfter(querySelect(this.sidePanelContent, "[data-elem=sidepanelBottomArea]"))
			.setToHorizontalOrientation()
			.build();

	}

	/**
	 */
	createEditor(editorContainer: HTMLElement) {
		const stopRunningMode = () => { this.setRunning(false); this.setDisabled(false); this.setTitle(""); };
		this.setTitle("Loading external Editor ...");
		this.setRunning(true);
		this.setDisabled(true);

		// eslint-disable-next-line @typescript-eslint/ban-ts-comment
		// @ts-ignore
		const requireObj = window.require;

		// configure the path to the VS Code worker scripts
		requireObj.config({ paths: { 'vs': WbProperties.get("vcUrls").config } });

		// load the editor module and create the instance
		requireObj(['vs/editor/editor.main'], function () {
			try {
				// eslint-disable-next-line @typescript-eslint/ban-ts-comment
				// @ts-ignore
				const monacoObj = window.monaco;

				// config editor languages
				for (const name in CodeEditor.languageConfigs) {
					monacoObj.languages.setLanguageConfiguration(name, CodeEditor.languageConfigs[name]);
				}

				// create editor instance
				CodeEditor.instance = monacoObj.editor.create(editorContainer, {
					value: textCollection["newSnippet"],
					language: CodeEditor.defaultLanguage,
					theme: CodeEditor.theme,
					automaticLayout: true // Resizes the editor if the window changes size
				});

				// create user key bindings
				const editor = CodeEditor.instance;
				if (editor) {
					CodeEditor.keyBindings.forEach((binding) => {
						editor.addCommand(binding.key(monacoObj.KeyMod, monacoObj.KeyCode), () => {
							editor.trigger('editor', binding.command, null);
						});
					});
				}
			} catch (e) {
				Logger.error(e);
			} finally {
				stopRunningMode();
			}
		});
	}

	/** END UI *****************************************************************/

	toggleCollapsed() {
		if (super.toggleCollapsed()) {
			if (this.previewDialog.isOpen()) {
				this.previewDialog.close();
			}
		}
		return this.state.isCollapsed;
	}

	togglePreview() {
		if (this.previewDialog.isOpen()) {
			this.previewDialog.close();
		} else {
			this.previewDialog.open();
		}
	}

	onPreview(dlg: ViewDialog) {
		this.iconPreview.switch({ flag: dlg.isOpen() });
	}

	/**
	 */
	setRunning(flag: boolean) {
		super.setRunning(flag);
		//this.pbRun.setEnabled(!flag);
	}

	/**
	 */
	setScript(scriptFile: DataFile | null) {
		if (scriptFile) {
			this.scriptDataFile = scriptFile;
			this.iconScriptSource.style.color = "green";
			CodeEditor.instance?.setValue(this.scriptDataFile.data ?? "");
			if (this.scriptDataFile.name.endsWith(".mjs")) {
				this.rbModuleMode.setValue("true");
			} else {
				this.rbSnippetMode.setValue("true");
			}
			this.pbRun.setText(this.scriptDataFile.name);
		} else {
			this.pbRun.setText("editor code");
			this.scriptDataFile = null;
			this.iconScriptSource.style.color = "";
		}
	}

	/**
	 */
	onModeChange() {
		if (this.hasSnippetMode()) {
			this.cbKeep.setEnabled(false);
			this.tfRunMethod.setEnabled(false);
			this.tfRunMethod.setValue("");
		} else {
			this.cbKeep.setEnabled(true);
			this.tfRunMethod.setEnabled(true);
		}
	}

	/**
	 */
	hasSnippetMode() {
		return this.rbSnippetMode.isChecked();
	}

	/**
	 */
	getCurrentCode() {
		return CodeEditor.instance?.getValue() ?? "";
	}

	/**
	 */
	getCurrentArgs() {
		return this.taArgs.getValue().trim();
	}

	/**
	 */
	getCurrentAttachments() {
		return this.attachmentHandler.getData();
	}

	/**
	 */
	runCurrentCode() {
		try {
			this.setRunning(true);
			if (this.hasSnippetMode()) {
				this.executeSnippetMode();
			} else {
				this.executeModuleMode();
			}
		} catch (e) {
			echo(e);
		} finally {
			this.setRunning(false);
		}
	}

	/**
	 */
	executeSnippetMode() {
		const executor = (context: unknown, scriptCode: string) => {
			return new Function(`"use strict";\n${scriptCode}`).bind(context);
		}
		executor(PlainJSContext, this.getCurrentCode())(this.getCurrentArgs(), this.getCurrentAttachments());
	}

	/**
	 */
	executeModuleMode() {
		let request = null;
		const runMethod = this.tfRunMethod.getValue().trim();
		const scriptSource = this.getCurrentCode();

		if (this.cbKeep.isChecked() && this.lastRequest) {
			request = this.lastRequest;
		} else {
			request = new PlaygroundRequest(this.refId, newSimpleId());
			request.addContent("mjs", scriptSource);
			this.lastRequest = request;
		}

		Webapi.doPOST(Webapi.service_upload_playground_content, request.toJson()).then(() => {
			import(playgroundUrl(`playground-run-code.mjs?id=${request.contentId}`))
				.then((module) => {
					if (runMethod && module[runMethod]) {
						module[runMethod](this.getCurrentArgs(), this.getCurrentAttachments());
					} else if (runMethod) {
						echo(`Run method [${runMethod}] NOT present in module`);
					} else {
						echo(`Current module source loaded - no explicite method executed`);
					}
				})
				.catch((e) => {
					echo(e);
				});
		});
	}

	/**
	 */
	saveOutput() {
		const fileName = "output_" + (this.scriptDataFile ? this.scriptDataFile.name : "playground") + ".txt";
		this.saveToFile(fileName, this.taOutput.getValue().trim());
	}

	/**
	 */
	copyOutputToClipboard() {
		this.copyToClipboard(this.taOutput.getValue().trim());
	}

	/**
	 */
	saveEditorCode() {
		const type = this.hasSnippetMode() ? "js" : "mjs";
		let fileName = `playground-script.${type}`;
		if (this.scriptDataFile) {
			fileName = this.scriptDataFile.name;
			this.scriptDataFile.data = this.getCurrentCode();
		}
		this.saveToFile(fileName, this.getCurrentCode());
	}

	/**
	 */
	copyEditorCodeToClipboard() {
		this.copyToClipboard(this.getCurrentCode());
	}

	/**
	 */
	askForCodeClearing() {
		WbApp.confirm({
			message: "<b>Create a new script</b><br>Do you want to delete/replace the entire editor content? <br>This can NOT be undone. <br><br>This action ONLY applies to the editor content."
		}, (yes) => yes ? this.clearCode() : null);
	}

	/**
	 */
	clearCode() {
		this.setScript(null);
		if (this.hasSnippetMode()) {
			CodeEditor.instance?.setValue(this.getText("newSnippet"));
		} else {
			CodeEditor.instance?.setValue(this.getText("newModule"));
			this.tfRunMethod.setValue("main");
		}
	}

	/**
	 */
	outputScrollTop() {
		this.taOutput.ctrl.scrollTop = this.taOutput.ctrl.scrollHeight;
	}

	/**
	 */
	addOutputLine(line: string) {
		this.taOutput.setValue(this.taOutput.getValue() + NL + line);
		this.outputScrollTop();
	}

	/**
	 */
	clearOutput() {
		if (!this.state.isRunning) {
			const lastValue = this.taOutput.getValue();
			this.taOutput.setValue("");
			return lastValue;
		}
		return "";
	}

	/**
	 */
	echoToOutput(obj: unknown) {
		if (obj) {
			this.addOutputLine(obj.toString());
		}
	}

	/**
	 */
	getText(id: string): string {
		return textCollection[id as keyof typeof textCollection];
	}
}

/**
 */
class PlaygroundRequest {
	clientId: string;
	contentId: string;
	keep = false;
	content: Record<string, string> = {};

	constructor(clientId: string, contentId: string) {
		this.clientId = clientId;
		this.contentId = contentId;
	}

	addContent(type: string, value: string) {
		this.content[type] = value;
	}

	toJson() {
		return JSON.stringify(this);
	}
}

/**
 * export this view component as singleton instance
 */
const viewInstance = new PlaygroundView("jsPlaygroundView");
export function getView() {
	return viewInstance;
}

/**
 * export execution context, functions and objects
 */
export function echo(obj: unknown, json = false) {
	Logger.consoleLog(obj);
	if (json && obj) {
		viewInstance.echoToOutput(JSON.stringify(obj));
	} else if (obj) {
		viewInstance.echoToOutput(obj);
	}
};

//execution context for plain js snippets
const PlainJSContext = {
	refId: "",
	echo: echo
};


/**
 */
class PreviewDialog extends ViewDialog {

	constructor(parent: HTMLElement) {
		super();
		this.parentElem = parent;
		this.initialize();
	}

	initialize() {
		this.createDialogElement();
		this.createDefaultContentContainer();

		this.setTitle("UI Preview");
		this.closeIcon.title = "Hide Preview";

		dolem(this.dialog()).style({ "min-width": "200px", "min-height": "100px", width: "500px", height: "350px" });

		dolem(this.iconbar).style({ display: "" })
			.add("a-icon", (icon) => {
				icon.class("dlg-header-action-icon").attrib({ iconname: Icons.trash(), title: "Clear Preview" });
			});

		this.initDragging();
		this.initResizing();

		this.isInitialized = true;
	}

}

/**
 * a text collection 
 */
const textCollection = {
	keep: `
Keep for Debugging - if checked
the local code file is preserved so it can be found in dev tools
e.g. to toggle debug breakpoints
in keep-mode NO editor code changes are reflected any more
`,

	snippetMode: `
In Snippet-Mode
the code gets executed as a sandbox function
this allows to run simple js snippets quick an easy
but there is NO module and NO run method support
`
	,

	moduleMode: `
In Module-Mode
the code gets loaded and executed as a JavaScript Module
this allows the import of other modules.
Furthermore a run method can be defined
`,

	newSnippet: `
// startup snippet
// this.echo('New JavaScript');
`,

	newModule: `
// startup snippet
// import { echo } from "features/js-playground.mjs";
//
// export const main = (args, attachments) => {
//     echo("New ModuleScript");
// };
`
}