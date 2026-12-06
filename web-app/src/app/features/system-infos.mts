/* Authored by iqbserve.de */

import { Logger } from 'core/logging.mjs';
import { typeUtil } from 'core/tools.mjs';
import { WorkView, SimpleTableHandler, TableData, TableCellInputComp } from 'core/view-classes.mjs';
import * as Icons from 'core/icons.mjs';
import * as Webapi from 'app/core/webapi.mjs';
import { WorkbenchInterface as WbApp } from 'app/workbench.mjs';
import { LinkDef, Links } from 'config/wbapp-properties.mjs';

import { TextareaComp, TextfieldComp, IconbarComp } from 'app/core/uicomponents.mjs';
import { dolem, UIDefaults, querySelect, onClicked, onKeyup, KEY, collectUIElementsFrom } from 'core/uitools.mjs';

/**
 * A Sample Info/Config view
 * simulating table data processing
 */
class SystemInfoView extends WorkView {

	tfName!: TextfieldComp;
	tfVersion!: TextfieldComp;
	tfDescription!: TextareaComp;
	lnkReadMore!: HTMLLinkElement;
	configIconBar!: IconbarComp;

	tableHandler!: SimpleTableHandler;

	needsViewDataRefresh = true;

	constructor(viewId: string) {
		super(viewId);
	}

	initialize() {
		super.initialize();
		this.setTitle("System Infos");

		this.createUI();

		this.isInitialized = true;
	}

	open() {
		super.open();

		getInfos((data: SystemInfoData) => {
			this.writeDataToView(data);
			this.setVisible(true);
		});
	}

	/** START UI *****************************************************************/
	createUI() {

		const workarea = this.viewWorkarea;
		const cls = UIDefaults.classes;

		dolem(workarea).style({ "flex-direction": "row" }).addHtml(`
            <span class="${cls.wkv_colcomp()}">
				<fieldset data-elem="appBox" class="${cls.wkv_compset(cls.wkv_compset_border())}" style="row-gap: 10px;">
                	<legend>Application</legend>
					<textfield-comp data-elem="tfName" readonly="true">
    					<label>Name:</label> 
						<input style="font-size: 18px; color: var(--isa-title-grayblue);" />
					</textfield-comp>
                	<textfield-comp data-elem="tfVersion" readonly="true">
						<label>Version:</label>
					</textfield-comp>

                	<textarea-comp data-elem="tfDescription" readonly="true" rows="3" style="align-items: baseline;">
						<label>Description:</label> 
						<textarea style="text-align: justify;" style="align-items: baseline;"></textarea>
					</textarea-comp>
            	</fieldset>

				<fieldset class="${cls.wkv_compset(cls.wkv_compset_border())}" style="padding-top: 10px;">
                	<legend>Configuration</legend>
					<iconbar-comp data-elem="configIconBar" style="gap: 20px;justify-content: flex-end; margin-bottom: 10px;">
						<a-icon iconname="${Icons.redo()}" title="Redo"></a-icon>
						<a-icon iconname="${Icons.save()}" title="Save"></a-icon>
					</iconbar-comp>

					${this.reworkHtml(tableHtml)}
				</fieldset>
			</span>

            <span data-elem="imageBox" class="${cls.wkv_colcomp()}">
				<span>
					<img src="assets/intro.png" alt="App Info" title="Jamn Workbench">
				</span>
				<div data-elem="linkBox" class="${cls.wkv_colcomp()}">
					<a data-elem="lnkReadMore" class="${cls.wkv_link_ctrl()}" title="Jamn Personal Server - All-In-One MicroService App" target="gitrepo" style="text-align: right;">More on GitHub Project Repository ...</a>
					<label-text style="text-align: left;">See also:</label-text>
					<a data-elem="" class="${cls.wkv_link_ctrl()}" ${Links.downloadLink.tagAttributes()} >Download a Zipfile Distribution</a>
					<a data-elem="" class="${cls.wkv_link_ctrl()}" ${Links.artifactRepo.tagAttributes()} >Demo Artifact Repository</a>
					<a data-elem="" class="${cls.wkv_link_ctrl()}" ${Links.homePage.tagAttributes()} >${Links.homePage.title}</a>
				</div>
			</span>

			<style>
				@scope(#${this.getViewId()} ) {
					fieldset[data-elem=appBox] label {
						min-width: 80px;
						text-align: right;
					}

					span[data-elem=imageBox] {
						border: 1px solid var(--border-gray);
						width: 100%; 
						justify-content: start; align-items: center; 
						margin-left: 40px; margin-right: 20px; 
						margin-top: 10px;
						margin-bottom: 20px;
					} 
					span[data-elem=imageBox] > span > img {
						width: 350px;
						border-bottom: 1px solid var(--border-gray);
					}

					div[data-elem=linkBox] {
						justify-content: center; 
						align-items: start;
						padding-top: 40px;
						gap: 15px;
					}
				}
			</style>

        `);

		collectUIElementsFrom(workarea, (key, elem) => {
			if (this.hasOwnProperty(key)) {
				this[key] = elem;
			}
		});

		onClicked(this.configIconBar.getIcon(Icons.save()), () => {
			updateInfos(getUpdateRequest(), (response: { status: string }) => {
				if (response?.status === "ok") {
					clearConfigChanges()
					Logger.info("App-Info update done");
				}
			});
		});

		onClicked(this.configIconBar.getIcon(Icons.redo()), () => {
			//open confirmation dialog
			WbApp.confirm({
				message: "<b>Undo all changes</b><br>Do you want to discard all changes?"
			}, (value) => value ? clearConfigChanges(true) : null);
		});

		this.tableHandler = new SimpleTableHandler(querySelect(workarea, "[data-elem=configTable]") as HTMLTableElement);
	}
	/** END UI *****************************************************************/

	/**
	 */
	setActionsEnabled(flag: boolean) {
		const styleProps = flag ? { "pointer-events": "all", color: "" } : { "pointer-events": "none", color: "var(--border-gray)" };

		for (const icon in this.configIconBar.getIcons()) {
			dolem(this.configIconBar.getIcons()[icon]).style(styleProps);
		}
	}

	/**
	 */
	writeDataToView(data: SystemInfoData) {
		if (this.needsViewDataRefresh) {
			clearConfigChanges();

			const sysProps = data.sysProps;
			const buildProps = data.buildProps;

			this.tfName.setValue(buildProps["appname"]);
			this.tfVersion.setValue(`${buildProps["version"]} - Build [${buildProps["build.date"]} UTC]`);
			this.tfDescription.setValue(buildProps["description"]);

			dolem(this.lnkReadMore).attrib({...Links.projectReadmeLink});

			//create+build a table data object
			const tableData = new TableData();
			// "data.config" has the structure: { name1:value1, name2:value2 ... }
			// create a 2 column tableData from it
			const names = Object.getOwnPropertyNames(sysProps);
			names.forEach((name) => {
				const row = new Map();
				//mark the read only key column to filter out 
				row.set("key:" + name, name);
				row.set(name, sysProps[name]);
				tableData.addRow(name, row);
			})

			//define cell editing on double click
			tableData.cellDblClick = (rowKey: string, colKey: string, evt: MouseEvent) => {

				//editing only for the value column
				if (!colKey.startsWith("key:")) {
					//get the origin data from the data object (model)
					const dataRow = tableData.rows.get(rowKey);
					if (!dataRow) { return; }
					const dataValue = dataRow.get(colKey) ?? "";

					//create+handle a simple cell input field
					const cellElem = evt.currentTarget as HTMLElement;
					if (cellElem.getElementsByTagName('input').length > 0) return;
					//for simplicity use the html table cell value
					const orgCellValue = cellElem.innerHTML;
					cellElem.innerHTML = '';

					const cellInputComp = new TableCellInputComp()
						.setClass("wkv-tblcell-edit-tf")
						.setBooleanValue(typeUtil.booleanFromString(orgCellValue));

					const { input: cellInput, datalist: cellDatalist } = this.tableHandler.newCellInputField(cellInputComp);
					cellInput.value = orgCellValue;

					cellInput.onblur = () => {
						let newValue = cellInput.value;
						cellInput.remove();
						if (cellDatalist) { cellDatalist.remove(); }
						if (typeUtil.isBooleanString(newValue) && !typeUtil.isBooleanString(orgCellValue)) {
							newValue = orgCellValue;
						}
						cellElem.innerHTML = newValue === orgCellValue ? orgCellValue : newValue;
						ckeckConfigChange(colKey, dataValue, cellElem);
					};

					cellInput.onkeydown = (evt: KeyboardEvent) => {
						if (KEY.isEnter(evt)) {
							cellInput.blur();
						} else if (KEY.isEscape(evt)) {
							cellInput.blur();
							cellElem.innerHTML = orgCellValue;
							ckeckConfigChange(colKey, dataValue, cellElem);
						}
					};

					cellElem.appendChild(cellInput);
					if (cellDatalist) { cellElem.appendChild(cellDatalist); }
					cellInput.focus();
				}
			};

			this.tableHandler.setData(tableData);
			this.tableHandler.sortByColumn(0);

			onClicked(this.tableHandler.getHeader(0).getElementsByTagName("a-icon")[0], () => {
				this.tableHandler.sortByColumn(0);
				this.tableHandler.toggleColSort();
			});

			onKeyup(this.tableHandler.getHeader(0).getElementsByTagName("input")[0], (evt) => {
				this.tableHandler.filterRows(0, (evt.target as HTMLInputElement).value);
			});
			this.needsViewDataRefresh = false;
		}
	}
}

//export this view component as singleton instance
let viewInstance: SystemInfoView;
export function getView() {
	if (!viewInstance) {
		viewInstance = new SystemInfoView("systemInfoView");
	}
	return viewInstance;
}

const configChanges = new Map<string, { elem: HTMLElement, orgData: string }>();
let systemConfigData: SystemInfoData | null = null;

type SystemInfoData = {
	sysProps: Record<string, string>,
	buildProps: Record<string, string>,
};

/**
 */
function getInfos(cb: (data: SystemInfoData) => void) {
	if (systemConfigData) {
		cb(systemConfigData);
	} else {
		Webapi.doGET<SystemInfoData>(`${Webapi.service_get_wbappconfiguration}?name=system`, { parseJson: true }).then((data) => {
			systemConfigData = data as SystemInfoData;
			cb(systemConfigData);
		});
	}
}

/**
 */
function updateInfos(request: unknown, cb: (response: { status: string }) => void) {
	//do nothing in demo sample
	//let jsonRquest = JSON.stringify(request);
	const response = { status: "ok" };
	cb(response);
}

/**
 */
function clearConfigChanges(undo = false) {
	configChanges.forEach((cell) => {
		cell.elem.style.setProperty("border-left", "");
		if (undo) { cell.elem.innerHTML = cell.orgData; };
	});
	configChanges.clear();
	getView().setActionsEnabled(false);
}

/**
 */
function ckeckConfigChange(key: string, orgVal: string, cellElem: HTMLElement) {
	const currentVal = cellElem.innerHTML;

	if (orgVal === currentVal) {
		configChanges.delete(key);
		cellElem.style.setProperty("border-left", "");
	} else {
		configChanges.set(key, { elem: cellElem, orgData: orgVal });
		cellElem.style.setProperty("border-left", "3px solid #32cd32");
	}
	getView().setActionsEnabled(configChanges.size !== 0);
}

/**
 */
function getUpdateRequest() {
	const request: { configChanges: Record<string, string> } = { "configChanges": {} };
	configChanges.forEach((cell, key) => {
		request.configChanges[key] = cell.elem.innerHTML;
	});
	return request;
}


const tableHtml = `
<div class="wkv-fix-tblhead-container">
	<table data-elem="configTable" class="wkv" style="table-layout:fixed;">
		<thead>
			<tr>
				<th class="wkv" style="width: 250px;">
					<span style="display: flex; align-items: center;">
						<span>Key:</span>
						<input type="text" id="config.filter.tf" placeholder="Filter ..."
							class="embedded-search-field" style="min-width: 60%;">
						<span style="width: 100%;"></span>
						<a-icon iconname="${Icons.tableSort()}" class="wkv-tblheader-ctrl" title="Sort"></a-icon>
					</span>
				</th>
				<th class="wkv">Value:</th>
			</tr>
		</thead>
		<tbody></tbody>
	</table>
</div>
`