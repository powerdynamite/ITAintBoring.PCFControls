// Pure helpers for the Checkbox List control. No React or PCF imports, so they can be unit-tested.

export type CellValue = boolean | number | string;

export interface Mapping {
    yes: CellValue;
    no: CellValue;
}

/**
 * Reads the "Options Mapping" setting, for example "True:True;False:False" (Yes/No columns)
 * or "True:100000000;False:100000001" (a choice column). Missing or broken parts fall back
 * to True/False. Unlike 0.0.x, the last pair no longer needs a trailing ";".
 */
export function parseMapping(text: string | null | undefined): Mapping {
    const found: Record<string, string> = {};
    for (const part of (text ?? "").split(";")) {
        const i = part.indexOf(":");
        if (i < 0) continue;
        const key = part.slice(0, i).trim().toLowerCase();
        const value = part.slice(i + 1).trim();
        if ((key === "true" || key === "false") && value) found[key] = value;
    }
    return { yes: toValue(found["true"] ?? "True"), no: toValue(found["false"] ?? "False") };
}

/** "True"/"False" become booleans and whole numbers become numbers (choice values); anything else stays text. */
export function toValue(text: string): CellValue {
    const t = text.trim();
    if (/^true$/i.test(t)) return true;
    if (/^false$/i.test(t)) return false;
    if (/^-?\d+$/.test(t)) return Number(t);
    return t;
}

/** Whether a value read from the grid means "on". Data sets return Yes/No columns as true, 1, "1" or "true". */
export function isOn(raw: unknown, yes: CellValue): boolean {
    if (raw === null || raw === undefined) return false;
    if (typeof yes === "boolean") {
        const r = typeof raw === "string" ? raw.trim().toLowerCase() : raw;
        const on = r === true || r === 1 || r === "1" || r === "true";
        const off = r === false || r === 0 || r === "0" || r === "false";
        return yes ? on : off;
    }
    if (typeof raw === "object" && raw !== null && "Value" in raw) return String((raw as { Value: unknown }).Value) === String(yes);
    return String(raw) === String(yes);
}

/** Rows whose name contains every word typed in the search box, ignoring case and accents. */
export function matches(name: string, search: string): boolean {
    const words = fold(search).split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const n = fold(name);
    return words.every((w) => n.includes(w));
}

export function fold(s: string): string {
    return s
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();
}

/** State of a column's "select all" box for the rows shown: all on, none on, or mixed. */
export function headerState(values: boolean[]): boolean | "mixed" {
    if (!values.length) return false;
    const on = values.filter(Boolean).length;
    if (on === 0) return false;
    return on === values.length ? true : "mixed";
}

/** A column can be switched only if it lives on the grid's own table (not a linked table's column, which contains a "."). */
export function canSwitch(columnName: string): boolean {
    return !!columnName && !columnName.includes(".");
}

/** Readable text for a Web API error. */
export function errorText(e: unknown): string {
    if (!e) return "";
    if (typeof e === "string") return e;
    const o = e as { message?: string; error?: { message?: string } };
    return o.error?.message ?? o.message ?? String(e);
}
