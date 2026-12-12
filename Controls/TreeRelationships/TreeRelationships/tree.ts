// Logic with no React or PCF dependencies, so it can be unit-tested with node --test.

export interface TreeRow {
    id: string;
    name: string;
    parentId: string;
}

export interface TreeNode {
    id: string;
    name: string;
    children: TreeNode[];
}

export const EMPTY_ID = "00000000-0000-0000-0000-000000000000";

export function normaliseId(id: string | null | undefined): string {
    return (id ?? "").replace(/[{}]/g, "").toLowerCase();
}

export function isSavedId(id: string | null | undefined): boolean {
    const n = normaliseId(id);
    return n !== "" && n !== EMPTY_ID;
}

/**
 * Builds the tree from flat rows. Rows whose parent is missing (not in the list, or filtered out by security)
 * become top-level nodes instead of disappearing, and a parent loop can't hang the control.
 */
export function buildTree(rows: TreeRow[]): TreeNode[] {
    const nodes = new Map<string, TreeNode>();
    for (const r of rows) nodes.set(r.id, { id: r.id, name: r.name, children: [] });
    const parentOf = new Map(rows.map((r) => [r.id, r.parentId]));

    const inLoop = (id: string): boolean => {
        const seen = new Set<string>();
        let cur: string | undefined = id;
        while (cur && nodes.has(cur)) {
            if (seen.has(cur)) return true;
            seen.add(cur);
            cur = parentOf.get(cur);
        }
        return false;
    };

    const roots: TreeNode[] = [];
    for (const r of rows) {
        const node = nodes.get(r.id)!;
        const parent = r.parentId && r.parentId !== r.id ? nodes.get(r.parentId) : undefined;
        if (parent && !inLoop(r.id)) parent.children.push(node);
        else roots.push(node);
    }
    const sort = (list: TreeNode[]) => {
        list.sort((a, b) => a.name.localeCompare(b.name));
        list.forEach((n) => sort(n.children));
    };
    sort(roots);
    return roots;
}

/** Every node under the given one (not the node itself). */
export function descendants(node: TreeNode): string[] {
    const out: string[] = [];
    const walk = (n: TreeNode) => n.children.forEach((c) => (out.push(c.id), walk(c)));
    walk(node);
    return out;
}

export function findNode(roots: TreeNode[], id: string): TreeNode | undefined {
    for (const n of roots) {
        if (n.id === id) return n;
        const hit = findNode(n.children, id);
        if (hit) return hit;
    }
    return undefined;
}

/** Ids of every node that has children: what "Expand all" opens. */
export function branchIds(roots: TreeNode[]): string[] {
    const out: string[] = [];
    const walk = (list: TreeNode[]) =>
        list.forEach((n) => {
            if (n.children.length) {
                out.push(n.id);
                walk(n.children);
            }
        });
    walk(roots);
    return out;
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Filters the tree by name. A node stays if it matches or something under it matches;
 * `open` lists the nodes to expand so every match is visible.
 */
export function filterTree(roots: TreeNode[], query: string): { roots: TreeNode[]; open: string[]; matches: number } {
    const q = fold(query.trim());
    if (!q) return { roots, open: [], matches: 0 };
    const open: string[] = [];
    let matches = 0;
    const keep = (list: TreeNode[]): TreeNode[] =>
        list.flatMap((n) => {
            const self = fold(n.name).includes(q);
            if (self) matches++;
            const kids = keep(n.children);
            if (kids.length) open.push(n.id);
            if (self) return [{ ...n, children: kids.length ? kids : n.children }];
            return kids.length ? [{ ...n, children: kids }] : [];
        });
    return { roots: keep(roots), open, matches };
}

/** Only the selected nodes and the path to them: what a read-only control shows. */
export function pruneToSelected(roots: TreeNode[], selected: Set<string>): TreeNode[] {
    return roots.flatMap((n) => {
        const kids = pruneToSelected(n.children, selected);
        return selected.has(n.id) || kids.length ? [{ ...n, children: kids }] : [];
    });
}

/**
 * What checking or unchecking a node changes. With cascade on, the nodes under it follow
 * (as in the original control); only rows whose state actually changes are returned.
 */
export function toggle(roots: TreeNode[], id: string, check: boolean, selected: Set<string>, cascade: boolean): string[] {
    const node = findNode(roots, id);
    const ids = node && cascade ? [id, ...descendants(node)] : [id];
    return ids.filter((x) => selected.has(x) !== check);
}

/** Web API paths for linking and unlinking, as the original control used (tree row -> relationship -> main row). */
export function refPaths(
    treeSet: string,
    treeId: string,
    relationship: string,
    mainSet: string,
    mainId: string,
    apiBase: string,
): { associate: string; body: string; disassociate: string } {
    const main = `${apiBase}/${mainSet}(${normaliseId(mainId)})`;
    const ref = `${apiBase}/${treeSet}(${normaliseId(treeId)})/${relationship}/$ref`;
    return {
        associate: ref,
        body: JSON.stringify({ "@odata.id": main }),
        disassociate: `${ref}?$id=${encodeURIComponent(main)}`,
    };
}

/** A readable message from a Web API error body or a thrown error. */
export function errorText(e: unknown): string {
    if (e && typeof e === "object") {
        const o = e as { message?: unknown; error?: { message?: unknown } };
        if (typeof o.error?.message === "string") return o.error.message;
        if (typeof o.message === "string") return o.message;
    }
    return String(e ?? "Unknown error");
}
