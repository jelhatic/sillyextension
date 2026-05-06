# Description Find & Replace — SillyTavern Extension

A VS Code-style **Find & Replace** panel for the **Description** field in the SillyTavern character editor.

## What it does

Adds a **Find & Replace** button right next to the existing **Ext. Media** button in the Description section header. Clicking it toggles an inline panel with:

| Feature | Details |
|---|---|
| **Find** | Live highlighting + match counter (`3 / 12`) |
| **Navigate** | ↑ / ↓ arrows (or `Shift+Enter` / `Enter` in the find box) |
| **Match Case** | `Aa` toggle |
| **Regex** | `.*` toggle — use full JS regular expressions |
| **Replace** | Replace the current match |
| **Replace All** | Replace every match at once |

All changes fire the correct DOM events so SillyTavern's autosave picks them up normally.

---

## Installation

### Via SillyTavern's built-in installer (recommended)

1. In SillyTavern open **Extensions → Download Extensions & Assets**.
2. Paste your GitHub URL and click **Install**.

### Manual

1. Clone / copy this folder into:
   ```
   SillyTavern/public/scripts/extensions/third-party/description-find-replace/
   ```
2. Restart SillyTavern (or reload the page).
3. Enable the extension in **Extensions** if it isn't already active.

---

## Usage

1. Open any character card for editing.
2. Scroll to the **Description** block.
3. Click **🔍 Find & Replace** (next to *Ext. Media*).
4. Type in the **Find** box — matches are highlighted in real time.
5. Navigate with the ↑ ↓ buttons or `Enter` / `Shift+Enter`.
6. Optionally enter a replacement string, then click **Replace** or **All**.

---

## License

AGPLv3
