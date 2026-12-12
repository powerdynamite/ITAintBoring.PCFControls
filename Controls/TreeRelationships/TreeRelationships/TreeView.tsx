import * as React from "react";
import {
    Button,
    Caption1,
    FluentProvider,
    Input,
    makeStyles,
    MessageBar,
    MessageBarBody,
    Spinner,
    Theme,
    tokens,
    Tree,
    TreeItem,
    TreeItemLayout,
} from "@fluentui/react-components";
import { branchIds, filterTree, pruneToSelected, TreeNode } from "./tree";

export interface TreeViewProps {
    roots: TreeNode[];
    selected: string[];
    busy: string[];
    loading: boolean;
    error?: string;
    truncated: boolean;
    disabled: boolean;
    theme: Theme;
    getString: (key: string) => string;
    onToggle: (id: string, check: boolean) => void;
    onDismissError: () => void;
}

const useStyles = makeStyles({
    root: { width: "100%", display: "flex", flexDirection: "column", rowGap: tokens.spacingVerticalS, backgroundColor: "transparent" },
    bar: { display: "flex", alignItems: "center", columnGap: tokens.spacingHorizontalS, flexWrap: "wrap" },
    filter: { flexGrow: 1, minWidth: "160px" },
    tree: { maxHeight: "420px", overflowY: "auto" },
    hint: { color: tokens.colorNeutralForeground3 },
});

export const TreeView: React.FC<TreeViewProps> = (p) => {
    const styles = useStyles();
    const s = p.getString;
    const [query, setQuery] = React.useState("");
    const [open, setOpen] = React.useState<Set<string>>(new Set());

    const selected = new Set(p.selected);
    // Read-only: show only the linked rows (and their parents), all open.
    const base = React.useMemo(
        () => (p.disabled ? pruneToSelected(p.roots, new Set(p.selected)) : p.roots),
        [p.disabled, p.roots, p.selected],
    );
    const filtered = React.useMemo(() => filterTree(base, query), [base, query]);
    const allBranches = React.useMemo(() => branchIds(base), [base]);
    // While filtering, every path to a match is open; otherwise the user's choice.
    const openItems = p.disabled ? new Set(allBranches) : query.trim() ? new Set([...open, ...filtered.open]) : open;

    const render = (list: TreeNode[]): React.ReactNode =>
        list.map((n) => (
            <TreeItem key={n.id} value={n.id} itemType={n.children.length ? "branch" : "leaf"}>
                <TreeItemLayout aside={p.busy.includes(n.id) ? <Spinner size="extra-tiny" /> : undefined}>{n.name}</TreeItemLayout>
                {n.children.length > 0 && <Tree>{render(n.children)}</Tree>}
            </TreeItem>
        ));

    return (
        <FluentProvider theme={p.theme} className={styles.root}>
            {p.error && (
                <MessageBar intent="error" onClick={p.onDismissError}>
                    <MessageBarBody>{p.error}</MessageBarBody>
                </MessageBar>
            )}
            {p.loading ? (
                <Spinner size="tiny" label={s("Loading")} labelPosition="after" />
            ) : (
                <>
                    <div className={styles.bar}>
                        <Input
                            className={styles.filter}
                            appearance="filled-darker"
                            placeholder={s("Filter")}
                            aria-label={s("Filter")}
                            value={query}
                            onChange={(_, d) => setQuery(d.value)}
                        />
                        <Button size="small" appearance="subtle" onClick={() => setOpen(new Set(allBranches))} disabled={!allBranches.length}>
                            {s("Expand_All")}
                        </Button>
                        <Button size="small" appearance="subtle" onClick={() => setOpen(new Set())} disabled={!allBranches.length}>
                            {s("Collapse_All")}
                        </Button>
                        <Caption1 className={styles.hint}>{s("Selected_Count").replace("{0}", String(p.selected.length))}</Caption1>
                    </div>
                    {filtered.roots.length === 0 ? (
                        <Caption1 className={styles.hint}>{query.trim() ? s("No_Match") : p.disabled ? s("None_Selected") : s("Empty")}</Caption1>
                    ) : (
                        <Tree
                            className={styles.tree}
                            aria-label={s("Tree_Label")}
                            selectionMode={p.disabled ? undefined : "multiselect"}
                            checkedItems={p.selected.map((id) => [id, true] as [string, boolean])}
                            onCheckedChange={(_, d) => {
                                const id = String(d.value);
                                if (!p.busy.includes(id)) p.onToggle(id, !selected.has(id));
                            }}
                            openItems={openItems}
                            onOpenChange={(_, d) => {
                                const next = new Set(open);
                                const id = String(d.value);
                                if (d.open) next.add(id);
                                else next.delete(id);
                                setOpen(next);
                            }}
                        >
                            {render(filtered.roots)}
                        </Tree>
                    )}
                    {p.truncated && <Caption1 className={styles.hint}>{s("Truncated")}</Caption1>}
                </>
            )}
        </FluentProvider>
    );
};
