# N:N Multi Select

> **Credits:** This control is a revamp of the [N:N Multiselect](https://github.com/ashlega/ITAintBoring.PCFControls/tree/master/Controls/NToNMultiSelect) by **[Alex Shlega](https://github.com/ashlega)** ([It Ain't Boring](https://www.itaintboring.com)). The idea of picking many-to-many links straight on the form, and of carrying choices made on a new row through the `NTONDATA:` text value, is Alex's. This version rebuilds the control on Fluent UI v9 and adds the features below.

Pick the rows linked to this one through a many-to-many relationship. Type to search, and the choices show as tags. On a saved row each pick is linked or unlinked straight away; on a new row the picks are linked when the row is saved.

## Works with
- [x] Model-driven apps
- [ ] Canvas apps (no: it needs the form's row)

## What's new compared with the original

| | Original (v0.0.109) | Revamp (v1.0.0) |
|---|---|---|
| Look | jQuery + Select2 with their own styles | Fluent UI v9 search box and tags, the same as modern Power Apps; follows the app's theme |
| Size | jQuery and Select2 shipped inside the control | Uses the platform's React and Fluent; no third-party scripts |
| Search | Starts with the typed text | Every typed word anywhere in the name, ignoring case and accents; best matches first |
| Errors | Browser `alert()` pop-ups | A message bar in the control. A failed link or unlink is undone on screen, so what you see is what is saved |
| Feedback | None while saving | A spinner on the tag being linked or unlinked |
| New rows | Needed the ItAintBoring.PCFSupport plugin to link the picks | Still writes the same `NTONDATA:` value, so the plugin keeps working. Without the plugin, the control links the picks itself after the first save |
| Read-only | Overlay over the control | Plain list of the linked rows, with "None linked" when empty |
| Settings missing | Script error | A message saying which settings to fill in |
| More than 5000 rows | Cut silently | A note says only the first 5000 can be picked |
| Placeholder | None | "Search to add..." or your own text |

## Upgrading from 0.0.109
The namespace (`ItAintBoring.PCFControls`), the control name and every property keep their names and types, so importing this version upgrades forms that already use the control. Nothing has to be set up again. The new *Placeholder* property is optional.

## Set up (model-driven form)
1. Add any **single line of text** column of the table to the form. The control uses it to carry picks on a new row.
2. Select it, then **Components → + Component → N:N Multi Select**.
3. Fill in:

| Property | Example | Description |
|---|---|---|
| Linked table (`linkedEntityName`) | `contact` | Table on the other side of the relationship |
| Linked table name column (`nameAttribute`) | `fullname` | Column shown for each row |
| Linked table ID column (`idAttribute`) | `contactid` | Primary key of the linked table |
| Relationship name (`relationshipName`) | `new_account_contact` | Schema name of the N:N relationship |
| Relationship table (`relationshipEntity`) | `new_account_contact` | The relationship's intersect table |
| FetchXML web resource (`linkedEntityFetchXmlResource`) | `/WebResources/new_activecontacts.xml` | Optional: limits which rows can be picked |
| Placeholder | `Add contacts...` | Optional: text in the empty search box |

4. Save and publish.

## How new rows work
While the row is unsaved, the control writes the picks to the text column as `NTONDATA:{...}`, in the same format as the original.
- With the ItAintBoring.PCFSupport plugin registered on Create, the plugin links them, as before.
- Without the plugin, the control links any pick that isn't linked yet the next time the saved row is shown. It then clears the `NTONDATA:` value, so the form shows one unsaved change; save it, or let autosave do it.

## Build
```
npm install
npm run build
npm test
```

## Licence
MIT, as the rest of this repository. Original control © Alex Shlega.
