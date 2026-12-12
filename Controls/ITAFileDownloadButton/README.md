# File Download Button

> **Credits:** This control is a revamp of [ITA File Download Button](https://github.com/ashlega/ITAintBoring.PCFControls/tree/master/Controls/ITAFileDownloadButton) by **[Alex Shlega](https://github.com/ashlega)** ([It Ain't Boring](https://www.itaintboring.com)). The idea of a form button that downloads a file built for the row (for example a PDF from a flow or an Azure Function) is Alex's. This version rebuilds it on Fluent UI v9 and adds the features below.

A button on the form that downloads a file from an address built from the row: a quote PDF, an export, a generated document.

## Works with
- [x] Model-driven apps
- [ ] Canvas apps (not tested)

## What's new compared with the original

| | Original (v0.0.15) | Revamp (v1.0.0) |
|---|---|---|
| Look | Bootstrap green button (bootstrap.min.css loaded on the form) | Fluent UI v9 button, primary or secondary; follows the app's theme |
| While downloading | No feedback; clicking again started another download | Spinner and "Downloading...", button disabled, Cancel button |
| Errors | An error page was saved as the file; network errors only in the console | A message bar with the status and the server's message, e.g. "500: Template missing" |
| Done | Nothing | "Downloaded Quote 1001.pdf" |
| Row values | Read from the form with `Xrm.Page` (unsupported, no lookups); `#id#` didn't work | `#column#` and `{column}` read the row's saved values with the Web API, including lookups; `{id}` and `#id#` work |
| File name | Template only | Template, else the name the server sends (Content-Disposition), else "download"; characters that aren't allowed are removed |
| New rows | Sent an empty id | "Save the row first." |
| Slow servers | Waited forever | Stops after 2 minutes with a message |
| GET requests | Sent a Content-Type header, which made other sites' CORS checks fail | Only POST sends a body and Content-Type |
| Safety | Any address | Only `https://`, `http://` or `/...` on this site |

## Upgrading from 0.0.15
The namespace (`ItAintBoring.PCFControls`), the control name and every property keep their names and types, so importing this version upgrades forms that already use the control. POST still sends `{"recordId": "..."}`, so existing flows and functions keep working. *Button style* is new.

## Set up (model-driven form)
1. Select any column on the form (it anchors the button).
2. **Components → + Component → File Download Button**.
3. Fill in:

| Property | Example | Description |
|---|---|---|
| Button title (`ButtonTitle`) | `Download quote #name#` | Text on the button |
| Download URL part 1-3 (`DownloadUrlP1`-`P3`) | `https://prod-01.westeurope.logic.azure.com/...&id={id}` | Joined into one address, for addresses longer than one setting allows |
| HTTP method (`HttpMethodName`) | `POST` | GET or POST. POST sends `{"recordId": "<id>"}` |
| File name (`FileNameTemplate`) | `Quote #quotenumber#.pdf` | Empty: the server's name |
| Open in new tab (`OpenInNewTab`) | `FALSE` | `TRUE` opens the file in a tab instead of saving it |
| Button style (`appearance`) | Primary | Primary or secondary |

4. Save and publish.

Tokens are the same as the IFrame control's: `{id}`, `{entity}`, `{value}`, `{orgurl}`, `{lcid}`, `{userid}` and any column. `#name#` works as before. Values are read when the button is clicked, so save the row first if you've changed it.

A server on another domain must allow requests from your Dynamics 365 address (CORS).

## Build
```
npm install
npm run build
npm test
```

## Licence
MIT, as the rest of this repository. Original control © Alex Shlega.
