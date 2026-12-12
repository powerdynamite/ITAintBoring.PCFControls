import * as React from "react";
import { webLightTheme } from "@fluentui/react-components";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { ListView, ListColumn, ListRow } from "./ListView";
import { canSwitch, errorText, isOn, Mapping, parseMapping } from "./options";

type Ctx = ComponentFramework.Context<IInputs>;
type DataSet = ComponentFramework.PropertyTypes.DataSet;

const PAGE_SIZE = 250;
const PARALLEL = 4;

const key = (id: string, col: string) => `${id}|${col}`;

export class CheckBoxList implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private context: Ctx;
    /** Values switched in this session, shown until the grid's own data agrees. */
    private overrides = new Map<string, boolean>();
    private busy = new Set<string>();
    private progress?: { done: number; total: number };
    private error?: string;

    public init(context: Ctx): void {
        this.context = context;
        const grid = context.parameters.tableGrid;
        if (grid.paging?.pageSize !== PAGE_SIZE) grid.paging?.setPageSize?.(PAGE_SIZE);
    }

    public updateView(context: Ctx): React.ReactElement {
        this.context = context;
        const grid = context.parameters.tableGrid;
        const s = (k: string) => context.resources.getString(k);
        const mapping = parseMapping(context.parameters.optionsMapping.raw);

        const viewColumns = (grid.columns ?? []).filter((c) => c.order >= 0).sort((a, b) => a.order - b.order);
        const [nameColumn, ...switchColumns] = viewColumns;
        const columns: ListColumn[] = switchColumns.map((c) => ({ name: c.name, label: c.displayName, editable: canSwitch(c.name) }));

        const rows: ListRow[] = grid.loading
            ? []
            : grid.sortedRecordIds.map((id) => {
                  const r = grid.records[id];
                  const values: Record<string, boolean> = {};
                  for (const c of switchColumns) {
                      const server = isOn(r.getValue(c.name), mapping.yes);
                      const k = key(id, c.name);
                      if (this.overrides.has(k) && this.overrides.get(k) === server && !this.busy.has(k)) this.overrides.delete(k);
                      values[c.name] = this.overrides.get(k) ?? server;
                  }
                  return { id, name: nameColumn ? r.getFormattedValue(nameColumn.name) || s("No_Name") : id, values };
              });

        const search = context.parameters.showSearch?.raw ?? "auto";
        return React.createElement(ListView, {
            nameLabel: nameColumn?.displayName ?? s("Name"),
            columns,
            rows,
            busy: Array.from(this.busy),
            loading: grid.loading,
            hasMore: !!grid.paging?.hasNextPage,
            progress: this.progress,
            error: this.error,
            noSwitchColumns: !!nameColumn && !switchColumns.length,
            showSearch: search === "yes" || (search === "auto" && (rows.length > 10 || !!grid.paging?.hasNextPage)),
            showSelectAll: context.parameters.showSelectAll?.raw !== "no",
            disabled: context.mode.isControlDisabled,
            height: context.mode.allocatedHeight > 0 ? context.mode.allocatedHeight : undefined,
            theme: context.fluentDesignLanguage?.tokenTheme ?? webLightTheme,
            getString: s,
            onSwitch: (ids, col, on) => void this.write(ids, col, on, mapping),
            onOpen: (id) => this.open(grid, id),
            onLoadMore: () => grid.paging.loadNextPage(),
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

    private open(grid: DataSet, id: string): void {
        const r = grid.records[id];
        if (r) grid.openDatasetItem(r.getNamedReference());
    }

    /** Saves the new value for each row, a few at a time. A row that fails goes back to its old value. */
    private async write(ids: string[], col: string, on: boolean, mapping: Mapping): Promise<void> {
        const grid = this.context.parameters.tableGrid;
        const table = grid.getTargetEntityType();
        const todo = ids.filter((id) => !this.busy.has(key(id, col)));
        if (!todo.length) return;
        const before = new Map(todo.map((id) => [id, this.current(grid, id, col, mapping)]));
        todo.forEach((id) => {
            this.overrides.set(key(id, col), on);
            this.busy.add(key(id, col));
        });
        this.progress = todo.length > 1 ? { done: 0, total: todo.length } : undefined;
        this.error = undefined;
        this.render();

        const failed: string[] = [];
        let firstError = "";
        for (let i = 0; i < todo.length; i += PARALLEL) {
            await Promise.all(
                todo.slice(i, i + PARALLEL).map(async (id) => {
                    try {
                        await this.context.webAPI.updateRecord(table, id, { [col]: on ? mapping.yes : mapping.no });
                    } catch (e) {
                        failed.push(id);
                        firstError ||= errorText(e);
                        this.overrides.set(key(id, col), before.get(id) ?? !on);
                    }
                    this.busy.delete(key(id, col));
                    if (this.progress) this.progress = { ...this.progress, done: this.progress.done + 1 };
                }),
            );
            this.render();
        }
        this.progress = undefined;
        if (failed.length) {
            const s = (k: string) => this.context.resources.getString(k);
            this.error = (failed.length === 1 ? s("Save_Error_One") : s("Save_Error_Many").replace("{0}", String(failed.length))) + " " + firstError;
        }
        this.render();
    }

    private current(grid: DataSet, id: string, col: string, mapping: Mapping): boolean {
        return this.overrides.get(key(id, col)) ?? isOn(grid.records[id]?.getValue(col), mapping.yes);
    }
}
