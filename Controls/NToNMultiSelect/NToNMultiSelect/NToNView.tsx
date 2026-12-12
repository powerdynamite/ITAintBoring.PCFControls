import * as React from "react";
import {
    Caption1,
    Combobox,
    FluentProvider,
    makeStyles,
    MessageBar,
    MessageBarBody,
    Option,
    Spinner,
    Tag,
    TagGroup,
    Theme,
    tokens,
} from "@fluentui/react-components";
import { filterRows, LinkedRow } from "./nton";

export interface NToNViewProps {
    rows: LinkedRow[];
    selected: string[];
    busy: string[];
    loading: boolean;
    error?: string;
    truncated: boolean;
    unsaved: boolean;
    disabled: boolean;
    placeholder: string;
    theme: Theme;
    getString: (key: string) => string;
    onAdd: (id: string) => void;
    onRemove: (id: string) => void;
    onDismissError: () => void;
}

const useStyles = makeStyles({
    root: { width: "100%", display: "flex", flexDirection: "column", rowGap: tokens.spacingVerticalS, backgroundColor: "transparent" },
    combo: { width: "100%" },
    tags: { flexWrap: "wrap", rowGap: tokens.spacingVerticalXS },
    hint: { color: tokens.colorNeutralForeground3 },
});

export const NToNView: React.FC<NToNViewProps> = (p) => {
    const styles = useStyles();
    const [query, setQuery] = React.useState("");
    const s = p.getString;

    const byId = React.useMemo(() => new Map(p.rows.map((r) => [r.id, r])), [p.rows]);
    const matches = React.useMemo(() => filterRows(p.rows, query), [p.rows, query]);
    const chosen = p.selected.map((id) => byId.get(id) ?? { id, name: s("Unknown_Row") });

    const onSelect = (_: unknown, data: { optionValue?: string; selectedOptions: string[] }) => {
        const id = data.optionValue;
        if (!id) return;
        if (data.selectedOptions.includes(id)) p.onAdd(id);
        else p.onRemove(id);
        setQuery("");
    };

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
                    {!p.disabled && (
                        <Combobox
                            className={styles.combo}
                            multiselect
                            freeform
                            appearance="filled-darker"
                            placeholder={p.placeholder}
                            value={query}
                            selectedOptions={p.selected}
                            onChange={(e) => setQuery((e.target as HTMLInputElement).value)}
                            onOptionSelect={onSelect}
                            aria-label={p.placeholder}
                        >
                            {matches.map((r) => (
                                <Option key={r.id} value={r.id} text={r.name}>
                                    {r.name}
                                </Option>
                            ))}
                            {matches.length === 0 && (
                                <Option key="__none" value="" text="" disabled>
                                    {s("No_Match")}
                                </Option>
                            )}
                        </Combobox>
                    )}
                    {chosen.length > 0 ? (
                        <TagGroup
                            className={styles.tags}
                            aria-label={s("Selected")}
                            onDismiss={p.disabled ? undefined : (_e, d) => p.onRemove(String(d.value))}
                        >
                            {chosen.map((r) => (
                                <Tag
                                    key={r.id}
                                    value={r.id}
                                    size="small"
                                    appearance="brand"
                                    dismissible={!p.disabled && !p.busy.includes(r.id)}
                                    dismissIcon={{ "aria-label": `${s("Remove")} ${r.name}` }}
                                    media={p.busy.includes(r.id) ? <Spinner size="extra-tiny" /> : undefined}
                                >
                                    {r.name}
                                </Tag>
                            ))}
                        </TagGroup>
                    ) : (
                        p.disabled && <Caption1 className={styles.hint}>{s("None_Selected")}</Caption1>
                    )}
                    {p.unsaved && chosen.length > 0 && <Caption1 className={styles.hint}>{s("Unsaved_Hint")}</Caption1>}
                    {p.truncated && <Caption1 className={styles.hint}>{s("Truncated")}</Caption1>}
                </>
            )}
        </FluentProvider>
    );
};
