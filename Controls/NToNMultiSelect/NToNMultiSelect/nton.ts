// Logic with no React or PCF dependencies, so it can be unit-tested with node --test.

export interface LinkedRow {
    id: string;
    name: string;
}

/** The settings the original control stores with pending choices (field names kept for the support plugin). */
export interface NToNSettings {
    len: string; // linked table
    ida: string; // linked table id column
    na: string; // linked table name column
    re: string; // relationship (intersect) table
    rn: string; // relationship name
}

export interface NToNData extends NToNSettings {
    actions: { guid: string; associate: boolean }[];
}

/** Prefix the original control and the ItAintBoring.PCFSupport plugin use for choices made on an unsaved row. */
export const PREFIX = "NTONDATA:";

export const EMPTY_ID = "00000000-0000-0000-0000-000000000000";

export function normaliseId(id: string | null | undefined): string {
    return (id ?? "").replace(/[{}]/g, "").toLowerCase();
}

export function isSavedId(id: string | null | undefined): boolean {
    const n = normaliseId(id);
    return n !== "" && n !== EMPTY_ID;
}

/** The value written to the bound column while the row is unsaved: the same shape as the original control. */
export function serialisePending(settings: NToNSettings, ids: string[]): string {
    const data: NToNData = { ...settings, actions: ids.map((guid) => ({ guid, associate: true })) };
    return PREFIX + JSON.stringify(data);
}

/** The ids waiting to be linked, read from a bound column value. Anything else gives an empty list. */
export function readPending(value: string | null | undefined): string[] {
    if (!value || !value.startsWith(PREFIX)) return [];
    try {
        const data = JSON.parse(value.slice(PREFIX.length)) as Partial<NToNData>;
        if (!Array.isArray(data.actions)) return [];
        const ids = data.actions
            .filter((a) => a && a.associate !== false && typeof a.guid === "string")
            .map((a) => normaliseId(a.guid))
            .filter(isSavedId);
        return Array.from(new Set(ids));
    } catch {
        return [];
    }
}

/** Ids in the wanted list that are not linked yet. */
export function missing(wanted: string[], linked: Iterable<string>): string[] {
    const have = new Set(Array.from(linked, normaliseId));
    return wanted.map(normaliseId).filter((id) => !have.has(id));
}

/** Rows whose name contains every word typed, ignoring case and accents; best matches (name starts with the text) first. */
export function filterRows(rows: LinkedRow[], query: string, limit = 50): LinkedRow[] {
    const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const q = fold(query.trim());
    if (!q) return rows.slice(0, limit);
    const words = q.split(/\s+/);
    const hits = rows.filter((r) => {
        const name = fold(r.name);
        return words.every((w) => name.includes(w));
    });
    hits.sort((a, b) => Number(!fold(a.name).startsWith(q)) - Number(!fold(b.name).startsWith(q)));
    return hits.slice(0, limit);
}

/** Web API paths for linking and unlinking, as the original control used (linked row -> relationship -> main row). */
export function refPaths(
    linkedSet: string,
    linkedId: string,
    relationship: string,
    mainSet: string,
    mainId: string,
    apiBase: string,
): { associate: string; body: string; disassociate: string } {
    const main = `${apiBase}/${mainSet}(${normaliseId(mainId)})`;
    const ref = `${apiBase}/${linkedSet}(${normaliseId(linkedId)})/${relationship}/$ref`;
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
