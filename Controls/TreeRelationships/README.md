# Tree Relationships

> **Credits:** This control is a revamp of [Tree Relationships](https://github.com/ashlega/ITAintBoring.PCFControls/tree/master/Controls/TreeRelationships) by **[Alex Shlega](https://github.com/ashlega)** ([It Ain't Boring](https://www.itaintboring.com)). The idea of showing a hierarchical table as a checkbox tree, and linking the checked rows through a many-to-many relationship, is Alex's. This version rebuilds it on Fluent UI v9 and adds the features below.

Pick linked rows from a hierarchy, such as regions, product categories or skills. Each row of the tree table points to its parent; tick a row to link it to the record on the form, untick it to unlink it.

## Works with
- [x] Model-driven apps (on a subgrid)
- [ ] Canvas apps (no: it needs the form's row)

## What's new compared with the original

| | Original (v0.0.287) | Revamp (v1.0.0) |
|---|---|---|
| Look | jsTree with its own icons and styles | Fluent UI v9 tree with checkboxes, the same as modern Power Apps; follows the app's theme |
| Scripts | jsTree downloaded from cdnjs.cloudflare.com at run time, plus jQuery | No third-party or external scripts: works where the content security policy blocks CDNs |
| Finding rows | Scroll and expand by hand | Filter box that opens the path to every match; Expand all and Collapse all |
| Count | None | "3 selected" next to the filter |
| Errors | Browser `alert()` pop-ups | A message bar in the control. A failed link is undone on screen, so what you see is what is saved |
| Feedback | None while saving | A spinner on each row being linked or unlinked |
| Children | Always ticked with the parent | Your choice with *Select children too* (on by default, as before) |
| Broken data | A row whose parent is missing disappeared; a parent loop could hang the form | Such rows show at the top level; loops are detected |
| New rows | Script errors (the row has no id yet) | "Save the row first, then pick from the tree." |
| Read-only | Overlay over the tree | Only the linked rows and their parents, expanded |
| Settings missing | Script error | A message saying which settings to fill in |

## Upgrading from 0.0.287
The namespace (`ItAintBoring.PCFControls`), the control name, the data set and every property keep their names and types, so importing this version upgrades forms that already use the control. *Select children too* is new and defaults to the old behaviour.

## Set up (model-driven form)
1. Add a subgrid to the form (any view; its rows aren't used).
2. Select it, then **Components → + Component → Tree Relationships**.
3. Fill in:

| Property | Example | Description |
|---|---|---|
| Tree table (`treeEntityName`) | `new_region` | Table whose rows form the tree |
| Parent lookup column (`treeEntityAttribute`) | `new_parentregionid` | Lookup on the tree table that points to the parent row |
| Tree table name column (`nameAttribute`) | `new_name` | Column shown for each row |
| Tree table ID column (`idAttribute`) | `new_regionid` | Primary key of the tree table |
| Relationship name (`relationshipName`) | `new_account_region` | Schema name of the N:N relationship |
| Relationship table (`relationshipEntity`) | `new_account_region` | The relationship's intersect table |
| Select children too | Yes | Ticking a row also ticks every row under it |

4. Save and publish.

## Build
```
npm install
npm run build
npm test
```

## Licence
MIT, as the rest of this repository. Original control © Alex Shlega.
