import * as React from "react";
import { webLightTheme } from "@fluentui/react-components";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { NToNView } from "./NToNView";
import {
    errorText,
    isSavedId,
    LinkedRow,
    missing,
    normaliseId,
    NToNSettings,
    readPending,
    refPaths,
    serialisePending,
} from "./nton";

const MAX_ROWS = 5000;

type Ctx = ComponentFramework.Context<IInputs>;

/** The form's table and row id. Not in the public typings, but present on model-driven forms (the original used context.page). */
function formRow(context: Ctx): { table: string; id: string } {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = context as any;
    const info = c.mode?.contextInfo ?? {};
    const page = c.page ?? {};
    return {
        table: info.entityTypeName || page.entityTypeName || "",
        id: normaliseId(info.entityId || page.entityId),
    };
}

export class NToNMultiSelect implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private context: Ctx;
    private notifyOutputChanged: () => void;
    private settings: NToNSettings | null = null;
    private mainTable = "";
    private mainId = "";
    private mainSet = "";
    private linkedSet = "";

    private rows: LinkedRow[] = [];
    private selected: string[] = [];
    private busy: string[] = [];
    private loading = true;
    private truncated = false;
    private error?: string;

    /** What getOutputs returns for the bound column; undefined leaves it alone. */
    private output: string | null | undefined;
    /** Choices read from the bound column after the first save, still to be linked. */
    private carried: string[] = [];

    public init(context: Ctx, notifyOutputChanged: () => void): void {
        this.context = context;
        this.notifyOutputChanged = notifyOutputChanged;
        const p = context.parameters;
        const read = (v: { raw: string | null }) => (v.raw ?? "").trim();
        const s: NToNSettings = {
            len: read(p.linkedEntityName),
            ida: read(p.idAttribute),
            na: read(p.nameAttribute),
            re: read(p.relationshipEntity),
            rn: read(p.relationshipName),
        };
        const row = formRow(context);
        this.mainTable = row.table;
        this.mainId = row.id;

        if (!this.mainTable) {
            this.fail(context.resources.getString("Model_Driven_Only"));
            return;
        }
        if (!s.len || !s.ida || !s.na || !s.re || !s.rn) {
            this.fail(context.resources.getString("Missing_Settings"));
            return;
        }
        this.settings = s;
        // Choices made on a new row travel in the bound column (as in the original control).
        // After the first save they are still there: link whatever is not linked yet.
        if (isSavedId(this.mainId)) this.carried = readPending(p.value.raw);
        else this.selected = readPending(p.value.raw);
        void this.load();
    }

    public updateView(context: Ctx): React.ReactElement {
        this.context = context;
        const id = formRow(context).id;
        if (this.settings && !isSavedId(this.mainId) && isSavedId(id)) {
            // The new row was just saved while the form stayed open.
            this.mainId = id;
            this.carried = [...this.selected];
            void this.load();
        }
        const s = (key: string) => context.resources.getString(key);
        return React.createElement(NToNView, {
            rows: this.rows,
            selected: this.selected,
            busy: this.busy,
            loading: this.loading && !this.error,
            error: this.error,
            truncated: this.truncated,
            unsaved: !!this.settings && !isSavedId(this.mainId),
            disabled: context.mode.isControlDisabled || !this.settings,
            placeholder: context.parameters.placeholder?.raw?.trim() || s("Placeholder"),
            theme: context.fluentDesignLanguage?.tokenTheme ?? webLightTheme,
            getString: s,
            onAdd: (rowId) => void this.change(rowId, true),
            onRemove: (rowId) => void this.change(rowId, false),
            onDismissError: () => {
                this.error = undefined;
                this.render();
            },
        });
    }

    public getOutputs(): IOutputs {
        const out = this.output;
        this.output = undefined;
        // null clears the column; the generated type only says string | undefined.
        return out === undefined ? {} : { value: out as string };
    }

    public destroy(): void {
        // Nothing to clean up: the platform unmounts the React tree.
    }

    private render(): void {
        this.context.factory.requestRender();
    }

    private fail(message: string): void {
        this.error = message;
        this.loading = false;
    }

    private apiBase(): string {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const page = (this.context as any).page as { getClientUrl?: () => string } | undefined;
        const url = page?.getClientUrl?.() ?? window.location.origin;
        return `${url.replace(/\/$/, "")}/api/data/v9.2`;
    }

    private async load(): Promise<void> {
        const s = this.settings;
        if (!s) return;
        this.loading = true;
        this.render();
        try {
            const [mainMeta, linkedMeta] = await Promise.all([
                this.context.utils.getEntityMetadata(this.mainTable, []),
                this.context.utils.getEntityMetadata(s.len, []),
            ]);
            this.mainSet = mainMeta.EntitySetName;
            this.linkedSet = linkedMeta.EntitySetName;

            const [rows, linked] = await Promise.all([this.loadRows(s), this.loadLinked(s)]);
            this.rows = rows;
            if (isSavedId(this.mainId)) {
                this.selected = linked;
                const todo = missing(this.carried, linked);
                const hadCarried = this.carried.length > 0;
                this.carried = [];
                for (const rowId of todo) {
                    if (await this.link(rowId, true)) this.selected = [...this.selected, rowId];
                }
                // The pending list has been used: clear it from the column, as the support plugin's result would.
                if (hadCarried && (this.context.parameters.value.raw ?? "").startsWith("NTONDATA:")) {
                    this.output = null;
                    this.notifyOutputChanged();
                }
            }
        } catch (e) {
            this.error = `${this.context.resources.getString("Load_Error")} ${errorText(e)}`;
        }
        this.loading = false;
        this.render();
    }

    private async loadRows(s: NToNSettings): Promise<LinkedRow[]> {
        const web = this.context.webAPI;
        let result: ComponentFramework.WebApi.RetrieveMultipleResponse;
        const resource = (this.context.parameters.linkedEntityFetchXmlResource.raw ?? "").trim();
        if (resource) {
            const res = await fetch(resource, { credentials: "same-origin" });
            if (!res.ok) throw new Error(`${resource}: ${res.status} ${res.statusText}`);
            result = await web.retrieveMultipleRecords(s.len, "?fetchXml=" + encodeURIComponent(await res.text()), MAX_ROWS);
        } else {
            result = await web.retrieveMultipleRecords(s.len, `?$select=${s.ida},${s.na}&$orderby=${s.na} asc`, MAX_ROWS);
        }
        this.truncated = !!result.nextLink;
        return result.entities
            .map((e) => ({ id: normaliseId(e[s.ida] as string), name: String(e[s.na] ?? "") }))
            .filter((r) => isSavedId(r.id));
    }

    private async loadLinked(s: NToNSettings): Promise<string[]> {
        if (!isSavedId(this.mainId)) return [];
        const result = await this.context.webAPI.retrieveMultipleRecords(
            s.re,
            `?$filter=${this.mainTable}id eq ${this.mainId}`,
            MAX_ROWS,
        );
        return result.entities.map((e) => normaliseId(e[s.ida] as string)).filter(isSavedId);
    }

    private async change(rowId: string, add: boolean): Promise<void> {
        const s = this.settings;
        if (!s || this.busy.includes(rowId)) return;
        const before = this.selected;
        this.selected = add ? [...before.filter((x) => x !== rowId), rowId] : before.filter((x) => x !== rowId);

        if (!isSavedId(this.mainId)) {
            // Unsaved row: keep the choices in the bound column until the row is saved.
            this.output = this.selected.length ? serialisePending(s, this.selected) : null;
            this.notifyOutputChanged();
            this.render();
            return;
        }
        this.busy = [...this.busy, rowId];
        this.render();
        const ok = await this.link(rowId, add);
        if (!ok) this.selected = add ? this.selected.filter((x) => x !== rowId) : [...this.selected, rowId];
        this.busy = this.busy.filter((x) => x !== rowId);
        this.render();
    }

    /** Links or unlinks one row straight away. Returns false and shows the error if it fails. */
    private async link(rowId: string, add: boolean): Promise<boolean> {
        const s = this.settings;
        if (!s) return false;
        const paths = refPaths(this.linkedSet, rowId, s.rn, this.mainSet, this.mainId, this.apiBase());
        try {
            const res = await fetch(add ? paths.associate : paths.disassociate, {
                method: add ? "POST" : "DELETE",
                credentials: "same-origin",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json; charset=utf-8",
                    "OData-MaxVersion": "4.0",
                    "OData-Version": "4.0",
                },
                body: add ? paths.body : undefined,
            });
            if (!res.ok) {
                let detail: unknown = `${res.status} ${res.statusText}`;
                try {
                    detail = await res.json();
                } catch {
                    // keep the status text
                }
                throw detail;
            }
            return true;
        } catch (e) {
            const key = add ? "Link_Error" : "Unlink_Error";
            this.error = `${this.context.resources.getString(key)} ${errorText(e)}`;
            return false;
        }
    }
}
