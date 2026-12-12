# CheckBox List

> **Credits:** This control is a revamp of [CheckBox List](https://github.com/ashlega/ITAintBoring.PCFControls/tree/master/Controls/CheckBoxList) by **[Alex Shlega](https://github.com/ashlega)** ([It Ain't Boring](https://www.itaintboring.com)). The idea of turning a subgrid into a list of on/off switches that save straight away is Alex's. This version rebuilds it on Fluent UI v9 and adds the features below.

Shows a subgrid's rows with a switch for each Yes/No column on its view. Flip a switch and the row is saved at once, without opening it. Good for checklists, opt-ins, or "which of these apply" lists.

## Works with
- [x] Model-driven apps (on a subgrid or a view)
- [ ] Canvas apps (not tested)

## What's new compared with the original

| | Original (v0.0.322) | Revamp (v1.0.0) |
|---|---|---|
| Look | Custom CSS switches | Fluent UI v9 switches and table, the same as modern Power Apps; follows the app's theme |
| Several Yes/No columns | Every switch in a row shared one id, so only the first column's switch worked | Each column works on its own |
| Long lists | Scroll | Search box (ignores case and accents). Shown automatically when there are more than 10 rows |
| Many rows at once | One click per row | A box in each column header switches every row shown on or off (respects the search) |
| Count | None | "3 of 12" next to each column name |
| Saving | No feedback; a failed save left the switch showing the wrong value | A spinner while saving; a failed save is undone on screen and the reason is shown |
| Opening a row | Double-click | Click the name, or double-click the row |
| Paging | Only the first page | 250 rows per page, with Load more |
| Options mapping | The last pair needed a trailing `;` | `True:1;False:0` works too; choice values are sent as numbers |
| View with no Yes/No column | Empty grid | A message saying to add Yes/No columns to the view |

## Upgrading from 0.0.322
The namespace (`ItAintBoring.PCFControls`), the control name, the data set (`tableGrid`) and *Options mapping* keep their names and types, so importing this version upgrades subgrids that already use the control. The two new settings default to the new behaviour (*Show search box*: Auto, *Show select all*: Yes).

## Set up (model-driven form)
1. Make a view whose **first column is the row's name**, followed by the Yes/No columns to switch.
2. Add a subgrid using that view, then **Components → + Component → CheckBox List**.
3. Fill in:

| Property | Example | Description |
|---|---|---|
| Options mapping (`optionsMapping`) | `True:True;False:False` | Stored values for on and off. For a two-value choice column, use its values: `True:100000000;False:100000001` |
| Show search box (`showSearch`) | Auto | Auto: more than 10 rows. Yes: always. No: never |
| Show select all (`showSelectAll`) | Yes | A box in each column header to switch every row shown |

4. Save and publish.

Columns from linked tables are shown but can't be switched (the control saves to the subgrid's own table).

## Build
```
npm install
npm run build
npm test
```

## Licence
MIT, as the rest of this repository. Original control © Alex Shlega.
