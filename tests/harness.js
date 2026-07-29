import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Set by `npm run coverage`: records which inline-script functions get called.
const COVERAGE_LOG = process.env.CLUB_COVERAGE_LOG;

function instrument(win) {
  if (!COVERAGE_LOG) return;
  for (const name of Object.getOwnPropertyNames(win)) {
    if (typeof win[name] !== 'function' || !/^[a-z]/.test(name)) continue;
    const original = win[name];
    if (!original.toString().startsWith('function')) continue;
    win[name] = function (...args) {
      appendFileSync(COVERAGE_LOG, `${name}\n`);
      return original.apply(this, args);
    };
  }
}

export function loadApp() {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/' });
  const win = dom.window;
  win.XLSX = {
    read: () => ({ SheetNames: ['Sheet1'], Sheets: { Sheet1: {} } }),
    utils: {
      sheet_to_json: () => [],
      aoa_to_sheet: (aoa) => ({ aoa }),
      book_new: () => ({ sheets: [] }),
      book_append_sheet: (wb, ws, name) => wb.sheets.push({ ws, name })
    },
    writeFile: () => {}
  };
  instrument(win);

  // Top-level `let`/`const` bindings of the inline scripts live in the realm's
  // lexical scope rather than on `window`, so reads/writes go through `eval`.
  const isIdentifier = (prop) => typeof prop === 'string' && /^[A-Za-z_$][\w$]*$/.test(prop);
  const app = new Proxy(win, {
    get: (target, prop) => {
      if (!isIdentifier(prop)) return target[prop];
      try { return target.eval(prop); } catch { return target[prop]; }
    },
    set: (target, prop, value) => {
      target.__testValue = value;
      if (isIdentifier(prop)) {
        try { target.eval(`${prop} = __testValue`); return true; } catch { /* not a script binding */ }
      }
      target[prop] = value;
      return true;
    }
  });

  return { dom, win, app, doc: win.document };
}

export function setValue(doc, id, value) {
  doc.getElementById(id).value = value;
}
