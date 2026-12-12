import * as React from "react";
import { webLightTheme } from "@fluentui/react-components";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { DownloadView } from "./DownloadView";
import { asText, columnNames, errorText, fill, needsSavedRow, normaliseId, pickColumn, safeUrl, tokenNames } from "./tokens";
import { chooseFileName, failureText, httpMethod, isYes } from "./download";

type Ctx = ComponentFramework.Context<IInputs>;

const TIMEOUT_MS = 120000;
const isSaved = (id: string) => !!id && !/^0{8}-/.test(id);

/** The form's table and row id. Not in the public typings, but present on model-driven forms. */
function formRow(context: Ctx): { table: string; id: string } {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = context as any;
    const info = c.mode?.contextInfo ?? {};
    const page = c.page ?? {};
    return { table: info.entityTypeName || page.entityTypeName || "", id: normaliseId(info.entityId || page.entityId) };
}

export class ITAFileDownloadButton implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private context: Ctx;
    private titleColumns: Record<string, string> = {};
    private titleFor = "";
    private busy = false;
    private error?: string;
    private done?: string;
    private abort?: AbortController;
    private cancelled = false;

    public init(context: Ctx): void {
        this.context = context;
    }

    public updateView(context: Ctx): React.ReactElement {
        this.context = context;
        const p = context.parameters;
        const s = (k: string) => context.resources.getString(k);
        const row = formRow(context);
        const value = asText(p.value.raw);

        // The title may use columns too (as in 0.0.x); read them when the row or anchor value changes.
        const titleTemplate = p.ButtonTitle.raw ?? "";
        const titleCols = columnNames(tokenNames(titleTemplate));
        const wanted = `${row.id}|${value}`;
        if (titleCols.length && isSaved(row.id) && wanted !== this.titleFor) {
            this.titleFor = wanted;
            void this.readColumns(row, titleCols).then((v) => {
                if (v) this.titleColumns = v;
                this.render();
            });
        }

        const allNames = tokenNames(this.urlTemplate() + " " + (p.FileNameTemplate.raw ?? ""));
        const unsaved = needsSavedRow(allNames) && !isSaved(row.id);
        const title = fill(titleTemplate, { ...this.titleColumns, ...this.builtIns(row, value) }, false).trim() || s("Default_Title");

        return React.createElement(DownloadView, {
            title,
            busy: this.busy,
            disabled: unsaved || !this.urlTemplate().trim(),
            hint: unsaved ? s("Save_First") : !this.urlTemplate().trim() ? s("No_Url") : undefined,
            error: this.error,
            done: this.done,
            primary: p.appearance?.raw !== "secondary",
            theme: context.fluentDesignLanguage?.tokenTheme ?? webLightTheme,
            getString: s,
            onClick: () => void this.download(),
            onCancel: () => {
                this.cancelled = true;
                this.abort?.abort();
            },
        });
    }

    public getOutputs(): IOutputs {
        return {};
    }

    public destroy(): void {
        this.abort?.abort();
    }

    private render(): void {
        this.context.factory.requestRender();
    }

    private urlTemplate(): string {
        const p = this.context.parameters;
        return (p.DownloadUrlP1.raw ?? "") + (p.DownloadUrlP2.raw ?? "") + (p.DownloadUrlP3.raw ?? "");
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

    /** Reads the row's saved values for the given columns. Sets the error and returns null if that fails. */
    private async readColumns(row: { table: string; id: string }, cols: string[]): Promise<Record<string, string> | null> {
        if (!cols.length) return {};
        try {
            const r = (await this.context.webAPI.retrieveRecord(row.table, row.id)) as Record<string, unknown>;
            const values: Record<string, string> = {};
            const missing: string[] = [];
            for (const c of cols) {
                const v = pickColumn(r, c);
                if (v === undefined) missing.push(c);
                else values[c] = v;
            }
            if (missing.length) {
                this.error = this.context.resources.getString("Unknown_Columns").replace("{0}", missing.join(", "));
                return null;
            }
            return values;
        } catch (e) {
            this.error = `${this.context.resources.getString("Read_Error")} ${errorText(e)}`;
            return null;
        }
    }

    private async download(): Promise<void> {
        if (this.busy) return;
        const p = this.context.parameters;
        const s = (k: string) => this.context.resources.getString(k);
        const row = formRow(this.context);
        this.busy = true;
        this.error = undefined;
        this.done = undefined;
        this.render();

        const abort = new AbortController();
        this.abort = abort;
        this.cancelled = false;
        const timer = window.setTimeout(() => abort.abort(), TIMEOUT_MS);
        try {
            const nameTemplate = p.FileNameTemplate.raw ?? "";
            const urlTemplate = this.urlTemplate();
            // Read the row at click time, so the newest saved values are used.
            const cols = await this.readColumns(row, columnNames(tokenNames(urlTemplate + " " + nameTemplate)));
            if (!cols) return;
            const values = { ...cols, ...this.builtIns(row, asText(p.value.raw)) };
            const url = safeUrl(fill(urlTemplate, values, true));
            if (!url) {
                this.error = s("Bad_Url");
                return;
            }
            const method = httpMethod(p.HttpMethodName.raw);
            const hasBody = method !== "GET";
            const res = await fetch(url, {
                method,
                signal: abort.signal,
                headers: hasBody ? { "Content-Type": "application/json" } : undefined,
                // Same body as 0.0.x, so existing flows and functions keep working.
                body: hasBody ? JSON.stringify({ recordId: row.id }) : undefined,
            });
            if (!res.ok) {
                const body = await res.text().catch(() => "");
                this.error = `${s("Download_Error")} ${failureText(res.status, res.statusText, body)}`;
                return;
            }
            const blob = await res.blob();
            const name = chooseFileName(fill(nameTemplate, values, false), res.headers.get("Content-Disposition"));
            this.save(blob, name, isYes(p.OpenInNewTab.raw));
            this.done = s("Done").replace("{0}", name);
        } catch (e) {
            if (abort.signal.aborted) this.error = this.cancelled ? s("Cancelled") : s("Timeout");
            else this.error = `${s("Download_Error")} ${errorText(e)} ${s("Cors_Hint")}`;
        } finally {
            window.clearTimeout(timer);
            if (this.abort === abort) this.abort = undefined;
            this.busy = false;
            this.render();
        }
    }

    private save(blob: Blob, name: string, newTab: boolean): void {
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        if (newTab) {
            a.target = "_blank";
            a.rel = "noopener";
        } else {
            a.download = name;
        }
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        a.remove();
        // Give the browser time to start the download or open the tab before the address is released.
        window.setTimeout(() => URL.revokeObjectURL(href), 60000);
    }
}
