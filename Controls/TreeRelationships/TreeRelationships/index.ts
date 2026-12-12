import * as React from "react";
import { webLightTheme } from "@fluentui/react-components";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { TreeView } from "./TreeView";
import { buildTree, errorText, isSavedId, normaliseId, refPaths, toggle, TreeNode } from "./tree";

const MAX_ROWS = 5000;

type Ctx = ComponentFramework.Context<IInputs>;

interface Settings {
    table: string; // tree table
    parent: string; // parent lookup column on the tree table
    id: string;
    name: string;
    rel: string; // relationship name
    relTable: string; // intersect table
}

/** The form's table and row id. Not in the public typings, but present on model-driven forms (the original used context.page). */
function formRow(context: Ctx): { table: string; id: string } {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = context as any;
    const info = c.mode?.contextInfo ?? {};
    const page = c.page ?? {};
    return { table: info.entityTypeName || page.entityTypeName || "", id: normaliseId(info.entityId || page.entityId) };
}

export class TreeRelationships implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private context: Ctx;
    private settings: Settings | null = null;
    private mainTable = "";
    private mainId = "";
    private mainSet = "";
    private treeSet = "";

    private roots: TreeNode[] = [];
    private selected = new Set<string>();
    private busy: string[] = [];
    private loading = true;
    private truncated = false;
    private error?: string;

    public init(context: Ctx): void {
        this.context = context;
        const p = context.parameters;
        const read = (v: { raw: string | null }) => (v.raw ?? "").trim();
        const s: Settings = {
            table: read(p.treeEntityName),
            parent: read(p.treeEntityAttribute),
            id: read(p.idAttribute),
            name: read(p.nameAttribute),
            rel: read(p.relationshipName),
            relTable: read(p.relationshipEntity),
        };
        const row = formRow(context);
        this.mainTable = row.table;
        this.mainId = row.id;
        const str = (k: string) => context.resources.getString(k);
        if (!this.mainTable) return this.fail(str("Model_Driven_Only"));
        if (Object.values(s).some((v) => !v)) return this.fail(str("Missing_Settings"));
        this.settings = s;
        if (isSavedId(this.mainId)) void this.load();
        else this.loading = false;
    }

    public updateView(context: Ctx): React.ReactElement {
        this.context = context;
        const s = (key: string) => context.resources.getString(key);
        const id = formRow(context).id;
        if (this.settings && !isSavedId(this.mainId) && isSavedId(id)) {
            this.mainId = id; // the new row was just saved
            void this.load();
        }
        const unsaved = !!this.settings && !isSavedId(this.mainId);
        return React.createElement(TreeView, {
            roots: this.roots,
            selected: Array.from(this.selected),
            busy: this.busy,
            loading: this.loading && !this.error,
            error: this.error ?? (unsaved ? s("Save_First") : undefined),
            truncated: this.truncated,
            disabled: context.mode.isControlDisabled || !this.settings || unsaved,
            theme: context.fluentDesignLanguage?.tokenTheme ?? webLightTheme,
            getString: s,
            onToggle: (nodeId, check) => void this.change(nodeId, check),
            onDismissError: () => {
                this.error = undefined;
                this.render();
            },
        });
    }

    public getOutputs(): IOutputs {
        return {};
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
            const web = this.context.webAPI;
            const [mainMeta, treeMeta] = await Promise.all([
                this.context.utils.getEntityMetadata(this.mainTable, []),
                this.context.utils.getEntityMetadata(s.table, []),
            ]);
            this.mainSet = mainMeta.EntitySetName;
            this.treeSet = treeMeta.EntitySetName;
            const parentCol = `_${s.parent}_value`;
            const [rows, linked] = await Promise.all([
                web.retrieveMultipleRecords(s.table, `?$select=${s.id},${s.name},${parentCol}&$orderby=${s.name} asc`, MAX_ROWS),
                web.retrieveMultipleRecords(s.relTable, `?$filter=${this.mainTable}id eq ${this.mainId}`, MAX_ROWS),
            ]);
            this.truncated = !!rows.nextLink;
            this.roots = buildTree(
                rows.entities
                    .map((e) => ({ id: normaliseId(e[s.id] as string), name: String(e[s.name] ?? ""), parentId: normaliseId(e[parentCol] as string) }))
                    .filter((r) => isSavedId(r.id)),
            );
            this.selected = new Set(linked.entities.map((e) => normaliseId(e[s.id] as string)).filter(isSavedId));
        } catch (e) {
            this.error = `${this.context.resources.getString("Load_Error")} ${errorText(e)}`;
        }
        this.loading = false;
        this.render();
    }

    private async change(nodeId: string, check: boolean): Promise<void> {
        const s = this.settings;
        if (!s) return;
        const cascade = this.context.parameters.selectChildren?.raw !== "no";
        const ids = toggle(this.roots, nodeId, check, this.selected, cascade).filter((x) => !this.busy.includes(x));
        if (!ids.length) return;
        // Show the change at once; undo any row that fails.
        ids.forEach((x) => (check ? this.selected.add(x) : this.selected.delete(x)));
        this.busy = [...this.busy, ...ids];
        this.render();
        for (const x of ids) {
            const ok = await this.link(x, check);
            if (!ok) {
                if (check) this.selected.delete(x);
                else this.selected.add(x);
            }
            this.busy = this.busy.filter((b) => b !== x);
            this.render();
        }
    }

    private async link(treeId: string, add: boolean): Promise<boolean> {
        const s = this.settings;
        if (!s) return false;
        const paths = refPaths(this.treeSet, treeId, s.rel, this.mainSet, this.mainId, this.apiBase());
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
            this.error = `${this.context.resources.getString(add ? "Link_Error" : "Unlink_Error")} ${errorText(e)}`;
            return false;
        }
    }
}
