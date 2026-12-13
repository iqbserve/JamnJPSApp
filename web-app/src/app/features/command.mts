/* Authored by iqbserve.de */

import { NL, newSimpleId, asDurationString, FileDataReader } from 'core/tools.mjs';
import { WsoCommonMessage, CommandDef, DataFile } from 'core/data-classes.mjs';
import { WorkView, AttachmentHandler, ViewDisableOverlay, DlgMessage } from 'core/view-classes.mjs';
import { dolem, UIDefaults, onClicked, collectUIElementsFrom } from 'core/uitools.mjs';
import { WorkbenchInterface as WbApp } from 'app/workbench.mjs';
import { ButtonComp, SimpleCrudComp, IconbarComp, TextareaComp } from 'app/core/uicomponents.mjs';
import * as Icons from 'core/icons.mjs';

/* Types */
import type { DynamicFunction, ExtenderFunction, FncArgs } from 'types/commons';

/**
 * A general View class for server side commands.
 * 
 * Commands are either server side JavaScripts or java extension classes.
 * The communication is done via websocket.
 * 
 * The client side command definitions are located in:
 *  - wb-features.mjs
 * The web socket counterpart on the server-side is:
 *  - org.isa.jps.comp.JPSWebSocketMessageProcessor
 * The server side JS scripts are located in subdir
 *  - "scripts"
 * The server side java extensions are located in subdir
 *  - "extensions"
 * 
 */
export class CommandView extends WorkView {
	//websocket communication ref id
	wsoRefId!: string;

	commandDef: CommandDef;
	commandName: string;
	runTime!: number;
	duration!: number;
	namedArgs: { [key: string]: string; } = { none: "" };

	//input element for file dialog
	attachmentFileReader!: FileDataReader;
	attachmentHandler!: AttachmentHandler;

	pbRun!: ButtonComp;
	argsComp!: SimpleCrudComp;
	taArgs!: TextareaComp;
	attachmentIconbar!: IconbarComp;
	outputIconbar!: IconbarComp;
	taOutput!: TextareaComp;
	ulAttachments!: HTMLUListElement;
	controlPanel!: HTMLElement;
	controlPanelOverlay = new ViewDisableOverlay();

	outputProps = { initHeight: "300px", hstep: 50, steps: 0 };

	//function to extend this general command view
	//with feature specifics
	viewExtender: DynamicFunction | null;

	constructor(viewId: string, cmdDef: CommandDef, viewExtender: DynamicFunction | null = null) {
		super(viewId);
		this.commandDef = cmdDef;
		this.commandName = this.commandDef.command + " " + this.commandDef.script;
		this.viewExtender = viewExtender;
	}

	initialize() {
		this.state.runInitialization(() => {
			super.initialize();

			this.setTitle(this.commandDef.title);

			//just demo data
			this.namedArgs = { help: "-h", testfile: "-file=test-data.json", cdata: '<![CDATA[ {"name":"HelloFunction", "args":["John Doe"]} ]]>' };

			this.viewMenu
				.addItem("Clear Output", () => {
					this.clearOutput(true);
				}, { separator: "top" })
				.addItem("Clear View", () => {
					this.clearAll();
				});

			this.createUI();

			this.attachmentHandler = new AttachmentHandler(this.ulAttachments);
			this.attachmentFileReader = new FileDataReader("text/*, .json, .txt", (dataFile: DataFile) => {
				this.attachmentHandler.addData(dataFile);
			});

			this.createWsoConnection();

			//extend the view with feature specifics
			this.viewExtender?.invoke((retVal: unknown) =>
				(retVal as ExtenderFunction<CommandView>)(this)
			);

			this.setVisible(true);
		});
	}

	/** START UI *****************************************************************/
	/**
	 */
	createUI() {

		const workarea = this.viewWorkarea;
		const cls = UIDefaults.classes;
		const argsTitle = (this.commandDef.options.args ? "Command arguments: -h for help" : "<no args>") + "\nStructured text like e.g. JSON must be wrapped in a <![CDATA[ structured text ]]> tag.";
		const argsPlaceholder = this.commandDef.options.args ? " -h + Enter for help" : "<no args>";

		dolem(workarea).style("gap: 10px;").addHtml(`
			<span data-elem="controlPanel" class="${cls.wkv_colcomp()}" style="position: relative; gap: 10px;">
				<button-comp data-elem="pbRun" iconname="${Icons.run()}" text="${this.commandName}" title="Run command">  
					<label>Command:</label>
				</button-comp>
				
				<div class="${cls.wkv_rowcomp()}" style="gap: 20px; align-items: flex-start;">
					<textarea-comp data-elem="taArgs" placeholder="${argsPlaceholder}" title="${argsTitle}" style="align-items: flex-start">
						<label>Args:</label>
						<textarea style="width: 400px; min-width: 400px; height: 45px; min-height: 45px; text-align: left"></textarea>
					</textarea-comp>
					<simple-crud-comp data-elem="argsComp" style="gap: 5px; align-items: end;"></simple-crud-comp>
				</div>

				<div class="${cls.wkv_rowcomp()}" style="align-items: flex-start;">
					<label-text class="${cls.wkv_label_ctrl()}">Attachments:</label-text>
					<span style="display: flex; flex-direction: column;">
						<iconbar-comp data-elem="attachmentIconbar" style="gap: 10px;">
							<a-icon iconname="${Icons.trash()}" title="Add attachment"></a-icon>
							<a-icon iconname="${Icons.plusNew()}" title="Remove attachment"></a-icon>
						</iconbar-comp>
						<ul data-elem="ulAttachments" class="${cls.wkv_list_ctrl()}" style="min-width: 385px; min-height: 20px; padding: 10px;"></ul>
					</span>
				</div>
			</span>

			<hr class="solid" style="width: 100%;">

			<div class="${cls.wkv_colcomp()}" style="width: 100%; align-items: flex-start;">
				<span style="display: flex; width: 100%; margin-bottom: 10px;">
					<label-text class="${cls.wkv_label_ctrl()}">Output:</label-text>
					<iconbar-comp data-elem="outputIconbar" style="flex: 1; gap: 15px; width: 100%;">
						<a-icon iconname="${Icons.trash()}" title="Delete current output"></a-icon>
						<a-icon iconname="${Icons.clipboardAdd()}" title="Copy current output to clipboard"></a-icon>
						<a-icon iconname="${Icons.save()}" title="Save current output to file"></a-icon>
						<span style="display: flex; flex-direction: row-reverse; gap: 15px; width: 100%; padding-right: 10px;">
							<a-icon iconname="${Icons.arwExpand()}" title="Expand height"></a-icon>
							<a-icon iconname="${Icons.arwCollapse()}" title="Reduce height"></a-icon>
						</span>
					</iconbar-comp>
				</span>

				<textarea-comp data-elem="taOutput" style="width: 100%;">
					<label style="display: none;"></label>
					<textarea style="resize: vertical; height: ${this.outputProps.initHeight}; font-family: var(--console-font);" disabled></textarea>
				</textarea-comp>
			</div>

			<style>
				@scope(#${this.getViewId()}) {
					label, label-text {
						width: 80px;
					}
				}
			</style>

		`);

		collectUIElementsFrom(workarea, (key, elem) => {
			if (this.hasOwnProperty(key)) {
				this[key] = elem;
			}
		});

		this.controlPanel.append(this.controlPanelOverlay.overlayElem);
		this.pbRun.setAction(() => { this.runCommand() });

		this.argsComp.setItems(Object.getOwnPropertyNames(this.namedArgs))
			.setBarPosition("bottom")
			.displayLabel(false)
			.setPlaceholder("named args")
			.setSelectionChangedAction(() => {
				this.setArgsSelection();
			})
			.setClearAction(() => {
				this.clearArgChoice();
			}, "Clear current selection and data")
			.setSaveAction(() => {
				this.saveArgChoice();
			}, "Save current named arg")
			.setDeleteAction(() => {
				this.deleteArgChoice();
			}, "Delete current named arg");

		onClicked(this.attachmentIconbar.getIcon(Icons.trash()), () => { this.clearAttachments(true) });
		onClicked(this.attachmentIconbar.getIcon(Icons.plusNew()), () => { this.attachmentFileReader.chooseFile() });

		onClicked(this.outputIconbar.getIcon(Icons.trash()), () => { this.clearOutput(true) });
		onClicked(this.outputIconbar.getIcon(Icons.clipboardAdd()), () => { this.copyOutputToClipboard() });
		onClicked(this.outputIconbar.getIcon(Icons.save()), () => { this.saveOutput() });
		onClicked(this.outputIconbar.getIcon(Icons.arwExpand()), () => { this.expandOutput() });
		onClicked(this.outputIconbar.getIcon(Icons.arwCollapse()), () => { this.reduceOutput() });

	}

	/** END UI *****************************************************************/

	/**
	 */
	createWsoConnection() {
		this.wsoRefId = newSimpleId(this.getViewId() + ":");
		WbApp.addWsoMessageListener((wsoMsg) => {

			if (wsoMsg.hasReference(this.wsoRefId)) {
				if (wsoMsg.hasStatusSuccess()) {
					this.setRunning(false);
					this.addOutputLine(NL + `Command finished: [${wsoMsg.status}] [${this.commandName}] [${asDurationString(this.runTime)}]`);
					this.addOutputLine(NL + "Return value:" + NL);
					this.addOutputLine(wsoMsg.bodydata);
				} else if (wsoMsg.hasStatusError()) {
					this.addOutputLine(NL + wsoMsg.error);
					this.setRunning(false);
				} else {
					this.addOutputLine(wsoMsg.bodydata);
				}
			} else if (wsoMsg.hasStatusError() && wsoMsg.error.includes("connection")) {
				this.addOutputLine(NL + wsoMsg.error);
				this.setRunning(false);
			} else if (wsoMsg.hasStatusError() && wsoMsg.hasReference("server.global")) {
				this.addOutputLine(NL + "WebSocket Error [" + wsoMsg.error + "] the central connection was closed.");
				this.setRunning(false);
			}
		});
	}

	/**
	 */
	clearAll() {
		this.clearArgChoice();
		this.clearAttachments();
		this.clearOutput(true);

		//resize elements
		this.taArgs.ctrl.style.width = "0px";
		this.taArgs.ctrl.style.height = "0px";

		this.taOutput.ctrl.style.height = this.outputProps.initHeight
	}

	/**
	 */
	clearOutput(ask = false) {
		if (this.taOutput.getValue().trim()) {
			const clear = () => {
				const lastValue = this.taOutput.getValue();
				this.taOutput.setValue("");
				return lastValue;
			};
			if (ask) {
				WbApp.confirm(new DlgMessage(`<b>Delete output</b><br>Do you want to delete the current output?`), (val) => {
					if (val) { return clear(); }
				});
			} else {
				return clear();
			}
		}
		return "";
	}

	/**
	 */
	clearAttachments(ask = false) {
		if (this.attachmentHandler.hasData()) {
			if (ask) {
				WbApp.confirm(new DlgMessage(`<b>Remove all attachments</b><br>Do you want to remove all current attachments?`), (val) => {
					if (val) { this.attachmentHandler.removeAllData(); }
				});
			} else {
				this.attachmentHandler.removeAllData();
			}
		}
	}

	/**
	 */
	clearArgChoice() {
		this.taArgs.setValue("");
		this.argsComp.setValue("");
	}

	/**
	 */
	setRunning(flag: boolean) {
		super.setRunning(flag);

		this.controlPanelOverlay.setVisible(flag);
		this.outputIconbar.getIcon(Icons.trash())?.setEnabled(!flag);

		if (flag) {
			this.runTime = Date.now();
		} else {
			this.runTime = Date.now() - this.runTime;
		}
	}

	/**
	 */
	runCommand() {
		const wsoMsg = new WsoCommonMessage(this.wsoRefId);
		wsoMsg.command = this.commandDef.command;
		wsoMsg.functionModule = this.commandDef.script;
		wsoMsg.argsSrc = this.taArgs.getValue().trim();

		if (this.attachmentHandler.hasData()) {
			this.attachmentHandler.getData().forEach((dataFile) => {
				wsoMsg.addAttachment(dataFile.name, dataFile.data);
			})
		}

		this.clearOutput();
		WbApp.sendWsoMessage(wsoMsg, () => {
			this.setRunning(true);
		});
	}

	/**
	 */
	addOutputLine(line: string) {
		this.taOutput.setValue(this.taOutput.getValue() + line + NL);
		this.taOutput.ctrl.scrollTop = this.taOutput.ctrl.scrollHeight;
	}

	/**
	 */
	setArgsSelection() {
		const key = this.argsComp.getValue();
		if (this.commandDef.options.args && this.namedArgs[key]) {
			this.taArgs.setValue(this.namedArgs[key]);
		}
	}

	/**
	 */
	saveArgChoice() {
		const key = this.argsComp.getValue();
		if (key != "") {
			this.namedArgs[key] = this.taArgs.getValue().trim();
			this.argsComp.addItem(key);
		}
	}

	/**
	 */
	deleteArgChoice() {
		const key = this.argsComp.getValue();

		if (this.namedArgs[key]) {
			WbApp.confirm(new DlgMessage(`<b>Delete entry</b><br>Do you want to delete named arg <b>[${key}]</b> ?`), (val) => {
				if (val) {
					delete this.namedArgs[key];
					this.argsComp.removeItem(key);
					this.clearArgChoice();
				}
			});
		}
	}

	/**
	 */
	saveOutput() {
		const fileName = "output_" + (this.commandDef.command + "_" + this.commandDef.script).replaceAll("/", "_") + ".txt";
		this.saveToFile(fileName, this.taOutput.getValue().trim());
	}

	/**
	 */
	copyOutputToClipboard() {
		this.copyToClipboard(this.taOutput.getValue().trim());
	}

	expandOutput() {
		const props = this.outputProps;
		props.steps = ++props.steps;
		const height = (props.steps * props.hstep).toString() + "vh";
		this.taOutput.ctrl.style.height = height;
	}

	reduceOutput() {
		const props = this.outputProps;
		props.steps = props.steps > 0 ? --props.steps : 0;

		if (props.steps > 0) {
			const height = (props.steps * props.hstep).toString() + "vh";
			this.taOutput.ctrl.style.height = height;
		} else {
			this.taOutput.ctrl.style.height = props.initHeight;
		}
	}
}


//export this view component as individual instances
//the view will get specified by the id and a CommandDef data object
const instances = new Map<string, CommandView>();

export function getView(args: FncArgs): CommandView {
	const id: string = args[0] as string;
	const def: CommandDef = args[1] as CommandDef;
	if (instances.has(id)) {
		return instances.get(id) as CommandView;
	} else {
		const view = new CommandView(id, def, args?.[2] as DynamicFunction);
		instances.set(id, view);
		return view;
	}
}

