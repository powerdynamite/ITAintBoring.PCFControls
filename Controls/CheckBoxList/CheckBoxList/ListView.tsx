import * as React from "react";
import {
    Button,
    Caption1,
    Checkbox,
    FluentProvider,
    Input,
    Link,
    makeStyles,
    MessageBar,
    MessageBarBody,
    Spinner,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableHeader,
    TableHeaderCell,
    TableRow,
    Theme,
    tokens,
} from "@fluentui/react-components";
import { headerState, matches } from "./options";

export interface ListColumn {
    name: string;
    label: string;
    editable: boolean;
}

export interface ListRow {
    id: string;
    name: string;
    values: Record<string, boolean>;
}

export interface ListViewProps {
    nameLabel: string;
    columns: ListColumn[];
    rows: ListRow[];
    busy: string[]; // "rowId|column"
    loading: boolean;
    hasMore: boolean;
    progress?: { done: number; total: number };
    error?: string;
    noSwitchColumns: boolean;
    showSearch: boolean;
    showSelectAll: boolean;
    disabled: boolean;
    height?: number;
    theme: Theme;
    getString: (key: string) => string;
    onSwitch: (rowIds: string[], column: string, on: boolean) => void;
    onOpen: (rowId: string) => void;
    onLoadMore: () => void;
    onDismissError: () => void;
}

const useStyles = makeStyles({
    root: { width: "100%", display: "flex", flexDirection: "column", rowGap: tokens.spacingVerticalS, backgroundColor: "transparent" },
    bar: { display: "flex", alignItems: "center", columnGap: tokens.spacingHorizontalM, flexWrap: "wrap" },
    search: { flexGrow: 1, minWidth: "180px", maxWidth: "360px" },
    scroll: { overflowY: "auto" },
    headerBox: { display: "flex", alignItems: "center", columnGap: tokens.spacingHorizontalXS },
    count: { color: tokens.colorNeutralForeground3, whiteSpace: "nowrap" },
    switchCell: { display: "flex", alignItems: "center", columnGap: tokens.spacingHorizontalXS },
    hint: { color: tokens.colorNeutralForeground3, padding: `${tokens.spacingVerticalS} 0` },
});

export const ListView: React.FC<ListViewProps> = (p) => {
    const styles = useStyles();
    const s = p.getString;
    const [query, setQuery] = React.useState("");
    const busy = new Set(p.busy);
    const shown = p.rows.filter((r) => matches(r.name, p.showSearch ? query : ""));
    const working = !!p.progress;

    const header = (c: ListColumn) => {
        const values = shown.map((r) => r.values[c.name]);
        const on = values.filter(Boolean).length;
        const count = <Caption1 className={styles.count}>{s("Count").replace("{0}", String(on)).replace("{1}", String(values.length))}</Caption1>;
        if (!p.showSelectAll || !c.editable || p.disabled) {
            return (
                <span className={styles.headerBox}>
                    {c.label} {count}
                </span>
            );
        }
        const state = headerState(values);
        return (
            <span className={styles.headerBox}>
                <Checkbox
                    checked={state}
                    disabled={!shown.length || working}
                    label={c.label}
                    aria-label={(state === true ? s("Clear_All") : s("Select_All")).replace("{0}", c.label)}
                    title={(state === true ? s("Clear_All") : s("Select_All")).replace("{0}", c.label)}
                    onChange={() => {
                        const target = state !== true;
                        p.onSwitch(
                            shown.filter((r) => r.values[c.name] !== target).map((r) => r.id),
                            c.name,
                            target,
                        );
                    }}
                />
                {count}
            </span>
        );
    };

    return (
        <FluentProvider theme={p.theme} className={styles.root}>
            {p.error && (
                <MessageBar intent="error" onClick={p.onDismissError}>
                    <MessageBarBody>{p.error}</MessageBarBody>
                </MessageBar>
            )}
            {p.noSwitchColumns && (
                <MessageBar intent="warning">
                    <MessageBarBody>{s("No_Switch_Columns")}</MessageBarBody>
                </MessageBar>
            )}
            {(p.showSearch || working) && (
                <div className={styles.bar}>
                    {p.showSearch && (
                        <Input
                            className={styles.search}
                            type="search"
                            appearance="filled-darker"
                            placeholder={s("Search")}
                            aria-label={s("Search")}
                            value={query}
                            onChange={(_, d) => setQuery(d.value)}
                        />
                    )}
                    {working && p.progress && (
                        <Spinner
                            size="extra-tiny"
                            labelPosition="after"
                            label={s("Updating").replace("{0}", String(p.progress.done)).replace("{1}", String(p.progress.total))}
                        />
                    )}
                </div>
            )}
            {p.loading ? (
                <Spinner size="tiny" label={s("Loading")} labelPosition="after" />
            ) : (
                <div className={styles.scroll} style={p.height ? { maxHeight: Math.max(p.height - 60, 160) } : { maxHeight: 480 }}>
                    <Table size="small" aria-label={p.nameLabel}>
                        <TableHeader>
                            <TableRow>
                                <TableHeaderCell>{p.nameLabel}</TableHeaderCell>
                                {p.columns.map((c) => (
                                    <TableHeaderCell key={c.name}>{header(c)}</TableHeaderCell>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {shown.map((r) => (
                                <TableRow key={r.id} onDoubleClick={() => p.onOpen(r.id)}>
                                    <TableCell>
                                        <Link onClick={() => p.onOpen(r.id)}>{r.name}</Link>
                                    </TableCell>
                                    {p.columns.map((c) => {
                                        const k = `${r.id}|${c.name}`;
                                        const on = r.values[c.name];
                                        return (
                                            <TableCell key={c.name}>
                                                <span className={styles.switchCell}>
                                                    <Switch
                                                        checked={on}
                                                        disabled={p.disabled || !c.editable || busy.has(k)}
                                                        aria-label={`${c.label}: ${r.name}`}
                                                        label={on ? s("On") : s("Off")}
                                                        onChange={(_, d) => p.onSwitch([r.id], c.name, d.checked)}
                                                    />
                                                    {busy.has(k) && !working && <Spinner size="extra-tiny" />}
                                                </span>
                                            </TableCell>
                                        );
                                    })}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                    {!shown.length && <Caption1 className={styles.hint}>{p.rows.length ? s("No_Match") : s("No_Records")}</Caption1>}
                    {p.hasMore && (
                        <Button appearance="subtle" onClick={p.onLoadMore}>
                            {s("Load_More")}
                        </Button>
                    )}
                </div>
            )}
        </FluentProvider>
    );
};
