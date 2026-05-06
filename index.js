// Description Find & Replace — SillyTavern Extension
// Injects a Find & Replace button next to "Ext. Media" in the Description block.

const MODULE_NAME = 'desc-find-replace';

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────

/** Escape special RegExp chars in a plain-text search string */
function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Find the Description textarea.
 *  ST uses #char_description on the main character editor.
 *  We also fall back to a broader selector for robustness.
 */
function getDescriptionTextarea() {
    return (
        document.getElementById('char_description') ||
        document.querySelector('textarea[name="description"]') ||
        document.querySelector('#character_popup textarea[name="description"]')
    );
}

// ──────────────────────────────────────────────
// Build & inject the Find/Replace widget
// ──────────────────────────────────────────────

const WIDGET_ID = 'dfr-widget';

function buildWidget() {
    if (document.getElementById(WIDGET_ID)) return; // already injected

    // ── Create widget DOM ──
    const widget = document.createElement('div');
    widget.id = WIDGET_ID;
    widget.innerHTML = `
        <div class="dfr-row">
            <span class="dfr-icon fa-solid fa-magnifying-glass" title="Find"></span>
            <input id="dfr-find"    class="dfr-input text_pole" type="text" placeholder="Find…"    autocomplete="off" spellcheck="false"/>
            <span class="dfr-match-count" id="dfr-count"></span>
            <button class="dfr-btn menu_button" id="dfr-prev"    title="Previous match (Shift+Enter)">&#8593;</button>
            <button class="dfr-btn menu_button" id="dfr-next"    title="Next match (Enter)">&#8595;</button>
            <label class="dfr-opt" title="Match case">
                <input type="checkbox" id="dfr-case"/> Aa
            </label>
            <label class="dfr-opt" title="Use regex">
                <input type="checkbox" id="dfr-regex"/> .*
            </label>
        </div>
        <div class="dfr-row">
            <span class="dfr-icon fa-solid fa-pen" title="Replace"></span>
            <input id="dfr-replace" class="dfr-input text_pole" type="text" placeholder="Replace…" autocomplete="off" spellcheck="false"/>
            <button class="dfr-btn menu_button" id="dfr-replace-one"  title="Replace current match">Replace</button>
            <button class="dfr-btn menu_button" id="dfr-replace-all"  title="Replace all matches">All</button>
        </div>
        <div class="dfr-row dfr-status-row">
            <span class="dfr-status" id="dfr-status"></span>
        </div>
    `;

    // ── Insert the widget right after the Description textarea ──
    const textarea = getDescriptionTextarea();
    if (!textarea) {
        console.warn(`[${MODULE_NAME}] Could not locate #char_description — will retry on next open.`);
        return;
    }
    // Walk up to find a suitable container (the block that holds the textarea)
    const container = textarea.closest('.description_block, .char_description_block, .block') || textarea.parentElement;
    container.appendChild(widget);

    // ── Wire up logic ──
    initWidget(textarea);
}

// ──────────────────────────────────────────────
// Core find/replace logic
// ──────────────────────────────────────────────

let _matches = [];      // array of {start, end} indices in the textarea value
let _current = -1;      // index into _matches currently highlighted

function getOptions() {
    return {
        caseSensitive: document.getElementById('dfr-case')?.checked ?? false,
        useRegex:      document.getElementById('dfr-regex')?.checked ?? false,
    };
}

function buildPattern(term, opts) {
    if (!term) return null;
    try {
        const flags = opts.caseSensitive ? 'g' : 'gi';
        const src   = opts.useRegex ? term : escapeRegex(term);
        return new RegExp(src, flags);
    } catch (e) {
        return null; // invalid regex — handled in UI
    }
}

function findAllMatches(text, pattern) {
    if (!pattern) return [];
    const hits = [];
    let m;
    // reset lastIndex to be safe
    pattern.lastIndex = 0;
    while ((m = pattern.exec(text)) !== null) {
        hits.push({ start: m.index, end: m.index + m[0].length });
        if (m[0].length === 0) pattern.lastIndex++; // avoid infinite loop on empty match
    }
    return hits;
}

function refreshMatches(textarea) {
    const term    = document.getElementById('dfr-find')?.value ?? '';
    const opts    = getOptions();
    const pattern = buildPattern(term, opts);
    const count   = document.getElementById('dfr-count');
    const status  = document.getElementById('dfr-status');

    if (!pattern) {
        _matches = [];
        _current = -1;
        if (count)  count.textContent  = '';
        if (status) status.textContent = term && opts.useRegex ? '⚠ invalid regex' : '';
        return;
    }

    _matches = findAllMatches(textarea.value, pattern);

    if (_matches.length === 0) {
        _current = -1;
        if (count)  count.textContent  = '0 results';
        if (status) status.textContent = '';
        return;
    }

    // Keep _current in bounds
    if (_current < 0 || _current >= _matches.length) _current = 0;
    if (count) count.textContent = `${_current + 1} / ${_matches.length}`;
    highlightCurrent(textarea);
}

function highlightCurrent(textarea) {
    if (_matches.length === 0 || _current < 0) return;
    const { start, end } = _matches[_current];
    textarea.focus();
    textarea.setSelectionRange(start, end);
    // Scroll the match into view inside the textarea
    // We do a quick trick: set scrollTop based on rough line-height
    const lineHeight  = parseInt(getComputedStyle(textarea).lineHeight) || 20;
    const textBefore  = textarea.value.substring(0, start);
    const linesBefore = (textBefore.match(/\n/g) || []).length;
    textarea.scrollTop = Math.max(0, linesBefore * lineHeight - textarea.clientHeight / 2);

    const count = document.getElementById('dfr-count');
    if (count) count.textContent = `${_current + 1} / ${_matches.length}`;
}

function navigate(direction, textarea) {
    if (_matches.length === 0) return;
    _current = (_current + direction + _matches.length) % _matches.length;
    highlightCurrent(textarea);
}

function replaceOne(textarea) {
    if (_matches.length === 0 || _current < 0) return;
    const replaceVal = document.getElementById('dfr-replace')?.value ?? '';
    const { start, end } = _matches[_current];
    const val = textarea.value;
    const newVal = val.substring(0, start) + replaceVal + val.substring(end);
    setTextareaValue(textarea, newVal);
    refreshMatches(textarea);
}

function replaceAll(textarea) {
    const term     = document.getElementById('dfr-find')?.value ?? '';
    const opts     = getOptions();
    const pattern  = buildPattern(term, opts);
    const replaceVal = document.getElementById('dfr-replace')?.value ?? '';
    const status   = document.getElementById('dfr-status');

    if (!pattern || !textarea.value) return;

    const before = textarea.value;
    const newVal = before.replace(pattern, replaceVal);
    const replaced = (before.match(pattern) || []).length;
    setTextareaValue(textarea, newVal);
    _current = -1;
    refreshMatches(textarea);
    if (status) status.textContent = `Replaced ${replaced} occurrence${replaced !== 1 ? 's' : ''}.`;
}

/**
 * Set the textarea value and fire the appropriate events so
 * SillyTavern's reactive code picks up the change.
 */
function setTextareaValue(textarea, newVal) {
    // React / jQuery reactive shim
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
    if (nativeInputValueSetter) {
        nativeInputValueSetter.call(textarea, newVal);
    } else {
        textarea.value = newVal;
    }
    textarea.dispatchEvent(new Event('input',  { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
}

// ──────────────────────────────────────────────
// Attach event listeners to widget elements
// ──────────────────────────────────────────────

function initWidget(textarea) {
    const findInput = document.getElementById('dfr-find');
    const caseChk   = document.getElementById('dfr-case');
    const regexChk  = document.getElementById('dfr-regex');

    // Live search as the user types
    findInput.addEventListener('input', () => {
        _current = 0;
        refreshMatches(textarea);
    });
    caseChk.addEventListener('change',  () => { _current = 0; refreshMatches(textarea); });
    regexChk.addEventListener('change', () => { _current = 0; refreshMatches(textarea); });

    // Enter / Shift+Enter in the find box to navigate
    findInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            navigate(e.shiftKey ? -1 : 1, textarea);
        }
    });

    document.getElementById('dfr-prev').addEventListener('click', () => navigate(-1, textarea));
    document.getElementById('dfr-next').addEventListener('click', () => navigate( 1, textarea));

    document.getElementById('dfr-replace-one').addEventListener('click', () => replaceOne(textarea));
    document.getElementById('dfr-replace-all').addEventListener('click', () => replaceAll(textarea));

    // Also re-run find when the textarea content changes externally
    textarea.addEventListener('input', () => {
        if (document.getElementById('dfr-find')?.value) refreshMatches(textarea);
    });
}

// ──────────────────────────────────────────────
// Inject the trigger button next to "Ext. Media"
// ──────────────────────────────────────────────

const BTN_ID = 'dfr-trigger-btn';

function injectTriggerButton() {
    if (document.getElementById(BTN_ID)) return;

    // The "Ext. Media" button lives inside the Description label row
    // ST HTML: <div class="..."> <label>Description</label> ... <a id="character_open_media_button">Ext. Media</a> </div>
    const extMediaBtn = document.getElementById('character_open_media_button');
    if (!extMediaBtn) return;

    const btn = document.createElement('div');
    btn.id        = BTN_ID;
    btn.className = 'menu_button fa_select';
    btn.title     = 'Find & Replace in Description';
    btn.innerHTML = '<i class="fa-solid fa-magnifying-glass-arrow-right"></i> Find & Replace';
    btn.style.cssText = 'margin-left:4px; cursor:pointer;';

    // Insert right after the Ext. Media button
    extMediaBtn.insertAdjacentElement('afterend', btn);

    btn.addEventListener('click', toggleWidget);
}

function toggleWidget() {
    const widget = document.getElementById(WIDGET_ID);
    if (!widget) {
        buildWidget();
        return;
    }
    const hidden = widget.style.display === 'none' || !widget.style.display;
    widget.style.display = hidden ? '' : 'none';
    if (hidden) {
        // focus the find input when opening
        setTimeout(() => document.getElementById('dfr-find')?.focus(), 50);
    }
}

// ──────────────────────────────────────────────
// Observe DOM for when the character editor opens
// (SillyTavern swaps panels dynamically)
// ──────────────────────────────────────────────

function tryInject() {
    injectTriggerButton();
    // If the widget was already built but the textarea was replaced (character switch),
    // rebuild it.
    const widget = document.getElementById(WIDGET_ID);
    if (widget) {
        const textarea = getDescriptionTextarea();
        if (textarea && !widget.parentElement?.contains(textarea)) {
            widget.remove();
            buildWidget();
        }
    }
}

const observer = new MutationObserver(() => tryInject());

// ──────────────────────────────────────────────
// Entry point
// ──────────────────────────────────────────────

(function init() {
    // SillyTavern exposes jQuery globally; use it for the APP_READY event
    // or fall back to a plain DOMContentLoaded + polling.
    const boot = () => {
        tryInject();
        observer.observe(document.body, { childList: true, subtree: true });
    };

    if (typeof SillyTavern !== 'undefined' && SillyTavern.getContext) {
        // Preferred: hook into the official event bus
        const { eventSource, event_types } = SillyTavern.getContext();
        if (eventSource && event_types?.APP_READY) {
            eventSource.on(event_types.APP_READY, boot);
        } else {
            // context available but no event bus yet — defer
            setTimeout(boot, 500);
        }
    } else if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
