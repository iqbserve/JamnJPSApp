/* Authored by iqbserve.de */
import { Logger } from 'core/logging.mjs';
import { WorkView } from 'core/view-classes.mjs';
import { WorkViewHtml } from 'core/view-templates.mjs';
import * as Webapi from 'app/core/webapi.mjs';
import * as Icons from 'core/icons.mjs';
import { WbProperties } from 'config/wbapp-properties.mjs';
import { WorkbenchInterface as WbApp } from 'app/workbench.mjs';

import { UIDefaults, newUId, setStyleOf, addHtmlTo, querySelect, onClicked } from 'core/uitools.mjs';
import type { SimpleCrudComp, TextfieldComp } from 'core/uicomponents.mjs';
import type { ValueComp } from 'types/commons';

export class DbConnectionDef {
    [key: string]: string;
    name = "";
    type = "";
    url = "";
    user = "";
    owner = "";
    constructor(name: string) {
        this.name = name;
    }
}

class DataBinding {
    ctrl: ValueComp;
    property: string;
    constructor(ctrl: ValueComp, property: string) {
        this.ctrl = ctrl;
        this.property = property;
    }
}

/**
 * A Database connection WorkView.
 */
class DbConnectionsView extends WorkView {
    //ui elements 
    DBComp!: SimpleCrudComp;
    tfDbUrl!: TextfieldComp;
    tfUser!: TextfieldComp;
    tfOwner!: TextfieldComp;
    tfPwd!: TextfieldComp;
    tfTestResult!: HTMLTextAreaElement;
    pbTest!: HTMLElement;
    bindings: DataBinding[] = [];
    //the connection data objects
    connections!: Record<string, DbConnectionDef>;
    constructor(id: string) {
        super(id, null);
        this.viewSource.setHtml(WorkViewHtml());
    }
    initialize() {
        super.initialize();
        this.setTitle("Database Connections");
        this.getConnections(() => {
            this.extendViewMenu();
            this.createUI();
            this.setVisible(true);
            this.isInitialized = true;
        });
    }
    /** START UI *****************************************************************/
    createUI() {

        const workarea = this.viewWorkarea;
        //css class macros
        const cls = UIDefaults.Instance().classes;

        setStyleOf(workarea, { "gap": "10px" });
        addHtmlTo(workarea, `
            <h2 style="font-weight: normal; user-select: none;">Define and edit database connection properties</h2>
            <simple-crud-comp data-elem="dbComp"></simple-crud-comp>
        `);

        const lb_style = `"width: 70px;"`;
        addHtmlTo(workarea, `
            <fieldset class="${cls.wkv_compset(cls.wkv_compset_border())}" style="row-gap: 10px;">
                <legend>Properties</legend>
                <textfield-comp data-elem="tfDbUrl" label="DB Url:" lbstyle=${lb_style} tfstyle="width: 600px;" placeholder="url like e.g. - jdbc:oracle:thin:@localhost:1521/XEPDB1"></textfield-comp>

                <div class="${cls.wkv_comp()}" style="gap: 20px;">
                    <textfield-comp data-elem="tfUser" label="User:" lbstyle=${lb_style} tfstyle="width: 150px;" placeholder="user name"></textfield-comp>
                    <textfield-comp data-elem="tfOwner" lbstyle="display: none;" tfstyle="width: 150px;" placeholder="optional owner"></textfield-comp>
                </div>
                
                <div class="${cls.wkv_comp()}" style="gap: 20px; align-items: baseline;">
                    <textfield-comp data-elem="tfPwd" label="Password:" lbstyle=${lb_style} tfstyle="width: 150px;" type="password" placeholder="********"></textfield-comp>
                    <button data-elem="pbTest" class="${cls.wkv_button_ctrl()}" title="Test connection" type="button" style="width: 156px; height: 26px;">Test</button>

                    <textarea data-elem="tfTestResult" class="${cls.wkv_textarea_ctrl(cls.textarea_readonly())}" id="847589" disabled rows="1" placeholder="<result>" title="Test Result" 
                        style="overflow: hidden; text-align: left; align-self: center; min-width: 80px; width: 80px;"></textarea>
                </div>
            </fieldset>
        `);

        this.createSidePanel();

        this.tfDbUrl = querySelect(workarea, "[data-elem=tfDbUrl]") as TextfieldComp;
        this.tfUser = querySelect(workarea, "[data-elem=tfUser]") as TextfieldComp;
        this.tfOwner = querySelect(workarea, "[data-elem=tfOwner]") as TextfieldComp;
        this.tfPwd = querySelect(workarea, "[data-elem=tfPwd]") as TextfieldComp;
        this.tfTestResult = querySelect(workarea, "[data-elem=tfTestResult]") as HTMLTextAreaElement;
        this.pbTest = querySelect(workarea, "[data-elem=pbTest]");

        Promise.resolve().then(() => {
            //setup crud component 
            this.DBComp = (querySelect(workarea, "[data-elem=dbComp]") as SimpleCrudComp)
                .setItems(Object.getOwnPropertyNames(this.connections))
                .setLabelText("Name:").displayLabel(true)
                .setPlaceholder("db connection name")
                .configure((comp, label, field, bar) => {
                    setStyleOf(field, { "width": "250px" });
                })
                .setSelectionChangedAction(() => {
                    this.writeDataToView();
                })
                .setClearAction(() => {
                    this.clearViewData();
                }, "Clear current selection and data")
                .setSaveAction(() => {
                    this.saveConnection();
                }, "Save current database connection")
                .setDeleteAction(() => {
                    this.deleteConnection();
                }, "Delete current database connection");

            onClicked(this.pbTest, () => {
                this.runTestDbConnection();
            });

            this.bindings.push(new DataBinding(this.DBComp, "name"));
            this.bindings.push(new DataBinding(this.tfDbUrl, "url"));
            this.bindings.push(new DataBinding(this.tfUser, "user"));
            this.bindings.push(new DataBinding(this.tfOwner, "owner"));
            this.bindings.push(new DataBinding(this.tfPwd, ""));
        });

    }

    /**
     */
    createSidePanel() {
        //macro to create list items 
        const makeLI = (iconClass: string, text: string) => {
            return `<li style='margin-block-end: 5px;'><span class="${iconClass}"></span> ${text}</li>`;
        };

        const sidePanelComp = document.createElement("div");
        setStyleOf(sidePanelComp, { "padding": "20px" });
        addHtmlTo(sidePanelComp, `
            <span style="display: flex; align-items: center;">
                <i class="${Icons.infoc('class')}" style="font-size: 22px; color: var(--info-light-green);"></i>
                <h3 style="margin-left: 20px; font-weight: normal; user-select: none;">DB Connections View</h3>
            </span>
            <p>Extension sample view to create and edit database connection information.</p>
            <p>Connections can be created and edited under a unique name.<br>After typing or selecting an existing name,<br>the connection data is loaded and displayed.</p>
            <ul>
                ${makeLI(Icons.eraser("class"), 'clears the current selection and data')}
                ${makeLI(Icons.save("class"), 'saves the current data')}
                ${makeLI(Icons.trash("class"), 'deletes the current connection')}
            </ul >
            <span>Java Source Code: </span><a class="wkv-link-ctrl" href="${WbProperties.get('links').DBConnectionExtension}" target="iqbserve.code">SampleExtension.java<a>
		`);

        this.installSidePanel(sidePanelComp).setWidth("350px");
        //show it opened
        this.toggleSidePanel();
    }

    extendViewMenu() {
        this.viewHeader.menu((menu) => {
            menu.addItem("Clear View", () => {
                this.clearViewData();
            }, { separator: "top" });
        });
    }
    /** END UI *****************************************************************/
    getConnections(cb: (connections: Record<string, DbConnectionDef>) => void) {
        if (this.connections) {
            cb(this.connections);
        }
        else {
            //load the data from server
            Webapi.doPOST<{ connections: DbConnectionDef[] }>(Webapi.service_get_dbconnections).then((response) => {
                if (typeof response === "string") {
                    throw new Error("Expected a JSON response for database connections");
                }
                //connections are sent as an array - create an object from it
                this.connections = {};
                response.connections.forEach((item) => this.connections[item.name] = item);
                cb(this.connections);
            });
        }
    }
    getCurrentConnection() {
        const key = this.DBComp.getValue();
        if (key && this.connections[key]) {
            return this.connections[key];
        }
        return null;
    }
    newConnection() {
        const key = this.DBComp.getValue();
        if (key && !this.connections[key]) {
            return new DbConnectionDef(key);
        }
        return null;
    }
    clearViewData(excludes: ValueComp[] = []) {
        if (!excludes.includes(this.DBComp)) {
            this.DBComp.setValue("");
        }
        this.bindings.forEach((binding) => {
            if (!excludes.includes(binding.ctrl)) {
                binding.ctrl.setValue("");
            }
        });
        this.showConnectionTestResult();
    }
    writeDataToView() {
        const excludes: ValueComp[] = [this.DBComp];
        const dbCon = this.getCurrentConnection();
        if (dbCon) {
            this.bindings.forEach((binding) => {
                if (dbCon[binding.property]) { //!excludes.includes(binding.ctrl)
                    binding.ctrl.setValue(dbCon[binding.property]);
                    excludes.push(binding.ctrl);
                }
            });
            this.clearViewData(excludes);
        }
    }
    readDataFromView(connection: DbConnectionDef) {
        const dbCon = connection || this.getCurrentConnection();
        if (dbCon) {
            this.bindings.forEach((binding) => {
                dbCon[binding.property] = binding.ctrl.getValue();
            });
        }
    }
    saveConnection() {
        const dbCon = this.getCurrentConnection() || this.newConnection();
        if (dbCon) {
            this.readDataFromView(dbCon);
            const request = JSON.stringify({ connections: [dbCon] });
            Webapi.doPOST<{ status: string; error?: string }>(Webapi.service_save_dbconnections, request).then((response) => {
                if (typeof response === "string") {
                    throw new Error("Expected a JSON response when saving database connections");
                }
                if (response.status === "ok") {
                    if (!this.connections[dbCon.name]) {
                        this.connections[dbCon.name] = dbCon;
                        this.DBComp.addItem(dbCon.name);
                    }
                    Logger.info("Saved: ok");
                }
                else if ((response.status === "error")) {
                    Logger.error("Save: error: " + response.error);
                }
            });
        }
    }
    deleteConnection() {
        const dbCon = this.getCurrentConnection();
        if (dbCon) {
            WbApp.confirm({
                message: `<b>Delete DB Connection</b><br>Do you want to delete <b>[${dbCon.name}]</b> connection?`
            }, (val) => {
                if (val) {
                    const request = JSON.stringify({ connections: [dbCon] });
                    Webapi.doPOST<{ status: string }>(Webapi.service_delete_dbconnections, request).then((response) => {
                        if (typeof response === "string") {
                            throw new Error("Expected a JSON response when deleting database connections");
                        }
                        if (response.status === "ok") {
                            delete this.connections[dbCon.name];
                            this.DBComp.removeItem(dbCon.name);
                            this.clearViewData();
                            Logger.info("Deleted: ok");
                        }
                    });
                }
            });
        }
    }
    runTestDbConnection() {
        const userId = this.tfUser.getValue();
        const pwd = this.tfPwd.getValue();
        const demoPwd = "XyZ$1a2b3c";
        if (userId) {
            if (demoPwd == pwd) {
                this.showConnectionTestResult(true);
            }
            else {
                this.showConnectionTestResult(false, `Connection refused - invalid credentials - demo password: ${demoPwd}`);
            }
        }
        else {
            this.showConnectionTestResult();
        }
    }
    showConnectionTestResult(status: boolean | number = -1, text = "") {
        const ctrl = this.tfTestResult;
        const okProps = { color: "green", resize: "none", width: "80px", height: ctrl.style.getPropertyValue("min-height") };
        if (status === false) { // NOSONAR
            ctrl.value = "FAILURE - " + text + "\n\n" + new Error("Connection test failed").stack;
            setStyleOf(ctrl, { color: "red", resize: "auto", width: "550px" });
        }
        else if (status === true) { // NOSONAR
            ctrl.value = "Success";
            setStyleOf(ctrl, okProps);
        }
        else {
            ctrl.value = "";
            okProps.color = "";
            setStyleOf(ctrl, okProps);
        }
    }
}
//export this view component as singleton instance
const viewInstance = new DbConnectionsView("dbConnectionsView");
export function getView() {
    return viewInstance;
}
