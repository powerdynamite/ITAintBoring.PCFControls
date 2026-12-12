import * as React from "react";
import { webLightTheme } from "@fluentui/react-components";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { FrameView } from "./FrameView";
import { asText, columnNames, cssHeight, errorText, fill, needsSavedRow, normaliseId, pickColumn, safeUrl, tokenNames } from "./tokens";

type Ctx = ComponentFramework.Context<IInputs>;

const isSaved = (id: string) => !!id && !/^0{8}-/.test(id);

/** The form's table and row id. Not in the public typings, but present on model-driven forms. */
function formRow(context: Ctx): { table: string; id: string } {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = context as any;
    const info = c.mode?.contextInfo ?? {};
    const page = c.page ?? {};
    return { table: info.entityTypeName || page.entityTypeName || "", id: normaliseId(info.entityId || page.entityId) };
}

export class IFrameControl implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private context: Ctx;
    private columns: Record<string, string> = {};
    private loadedFor = ""; // "id|value|reloads" the column values were read for
    private reading = false;
    private error?: string;
    private reloads = 0;

    public init(context: Ctx): void {
        this.context = context;
    }

    public updateView(context: Ctx): React.ReactElement {
        this.context = context;
        const s = (k: string) => context.resources.getString(k);
        const template = context.parameters.src.raw ?? "";
        const names = tokenNames(template);
        const row = formRow(context);
        const value = asText(context.parameters.value.raw);
        const cols = columnNames(names);

        // Read the row's columns again when the row is saved, the bound value changes, or Reload is pressed.
        const wanted = `${row.id}|${value}|${this.reloads}`;
        if (cols.length && isSaved(row.id) && wanted !== this.loadedFor && !this.reading) {
            this.loadedFor = wanted;
            void this.readColumns(row.table, row.id, cols);
        }

        let message: string | undefined;
        let url = "";
        if (!template.trim()) message = s("No_Src");
        else if (needsSavedRow(names) && !isSaved(row.id)) message = s("Save_First");
        else {
            const filled = fill(template, { ...this.columns, ...this.builtIns(row, value) }, true);
            const safe = safeUrl(filled);
            if (!safe) message = s("Bad_Url");
            else url = safe;
        }

        return React.createElement(FrameView, {
            url,
            message,
            error: this.error,
            waiting: this.reading && !!cols.length,
            height: cssHeight(context.parameters.height.raw),
            showToolbar: context.parameters.showToolbar?.raw !== "no",
            reloadKey: this.reloads,
            label: context.mode.label || s("Control_Name"),
            theme: context.fluentDesignLanguage?.tokenTheme ?? webLightTheme,
            getString: s,
            onReload: () => {
                this.reloads++;
                this.error = undefined;
                this.render();
            },
        });
    }

    public getOutputs(): IOutputs {
        // The bound column is only read. (0.0.x wrote its formatted text back, which could change numbers.)
        return {};
    }

    public destroy(): void {
        // Nothing to clean up: the platform unmounts the React tree.
    }

    private render(): void {
        this.context.factory.requestRender();
    }

    private builtIns(row: { table: string; id: string }, value: string): Record<string, string> {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const page = (this.context as any).page as { getClientUrl?: () => string } | undefined;
        const us = this.context.userSettings;
        return {
            id: isSaved(row.id) ? row.id : "",
            entity: row.table,
            value,
            orgurl: (page?.getClientUrl?.() ?? window.location.origin).replace(/\/$/, ""),
            lcid: String(us?.languageId ?? ""),
            userid: normaliseId(us?.userId),
        };
    }

    private async readColumns(table: string, id: string, cols: string[]): Promise<void> {
        this.reading = true;
        this.render();
        try {
            const r = (await this.context.webAPI.retrieveRecord(table, id)) as Record<string, unknown>;
            const values: Record<string, string> = {};
            const missing: string[] = [];
            for (const c of cols) {
                const v = pickColumn(r, c);
                if (v === undefined) missing.push(c);
                else values[c] = v;
            }
            this.columns = values;
            this.error = missing.length ? this.context.resources.getString("Unknown_Columns").replace("{0}", missing.join(", ")) : undefined;
        } catch (e) {
            this.error = `${this.context.resources.getString("Read_Error")} ${errorText(e)}`;
        }
        this.reading = false;
        this.render();
    }
}
