# IFrame

> **Credits:** This control is a revamp of [IFrame Control](https://github.com/ashlega/ITAintBoring.PCFControls/tree/master/Controls/IFrameControl) by **[Alex Shlega](https://github.com/ashlega)** ([It Ain't Boring](https://www.itaintboring.com)). The idea of a PCF control that shows a page on a form, set up from the form editor, is Alex's. This version rebuilds it on Fluent UI v9 and adds the features below.

Shows a web page on a form, such as a map, a report, a dashboard or a page from another system. The address can include values from the row, so each row shows its own page.

## Works with
- [x] Model-driven apps
- [ ] Canvas apps (not tested)

## What's new compared with the original

| | Original (v0.0.52) | Revamp (v1.0.1) |
|---|---|---|
| Address | Fixed text | Tokens from the row: `{id}`, `{entity}`, `{value}`, `{orgurl}`, `{lcid}`, `{userid}`, or any column, e.g. `https://maps.example.com/?q={address1_city}` |
| Loading | Blank until the page appears | A spinner; after 10 seconds a hint to open the page in a new tab |
| Sites that refuse to be framed | Blank box, no explanation | Open in new tab button; for pages on another site, a note next to it: "Page blank? Some sites don't allow being shown inside other pages." (browsers don't tell a page when a site refuses, so the control can't detect it) |
| Reload | Reload the whole form | Reload button |
| New rows | Showed the page with an empty id | "Save the row to show this page." |
| Safety | Any address, including `javascript:` | Only `https://`, `http://` or `/...` on this site; values are URL-encoded |
| Bound column | Wrote its formatted text back (could change numbers, e.g. `1,000`) | Only read |
| Height | Text, used as given | `400`, `400px`, `60vh`, ... with a 400px fallback |
| Errors | None | A message bar, e.g. "The address uses columns this table doesn't have: adress1_city." |

## Upgrading from 0.0.52
The namespace (`ItAintBoring.PCFControls`), the control name and every property keep their names and types, so importing this version upgrades forms that already use the control. *Show toolbar* is new and on by default. Fixed addresses work as before.

## Set up (model-driven form)
1. Select any column on the form (it anchors the control; its value can be used as `{value}`).
2. **Components → + Component → IFrame**.
3. Fill in:

| Property | Example | Description |
|---|---|---|
| Address (`src`) | `https://www.bing.com/maps?q={address1_city}` | Page to show. Tokens are replaced with the row's saved values |
| Height (`height`) | `450` | Pixels, or `px`, `vh`, `em`, `rem` |
| Show toolbar (`showToolbar`) | Yes | Loading progress, Reload, Open in new tab |

4. Save and publish.

### Tokens
| Token | Value |
|---|---|
| `{id}` | The row's id (needs a saved row) |
| `{entity}` | The table's logical name |
| `{value}` | The anchor column's value |
| `{orgurl}` | This environment's address, e.g. `https://contoso.crm.dynamics.com` |
| `{lcid}` | The user's language, e.g. `1033` |
| `{userid}` | The user's id |
| `{column}` | Any column of the row, by logical name. Lookups give the id |

Column values are read when the form opens, after the row is saved and when the anchor column changes.

## Build
```
npm install
npm run build
npm test
```

## Licence
MIT, as the rest of this repository. Original control © Alex Shlega.
