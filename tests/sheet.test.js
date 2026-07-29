import { describe, it, expect, beforeEach } from 'vitest';
import { loadApp } from './harness.js';

let win, app, doc;

beforeEach(() => {
  ({ win, app, doc } = loadApp());
});

const status = () => doc.getElementById('excel-status').textContent;

describe('escH', () => {
  it('escapes HTML-significant characters', () => {
    expect(app.escH('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });

  it('renders nullish values as an empty string', () => {
    expect(app.escH(null)).toBe('');
    expect(app.escH(undefined)).toBe('');
  });

  it('stringifies numbers', () => {
    expect(app.escH(12)).toBe('12');
  });
});

describe('renderSheet', () => {
  it('shows the empty state when there are no headers', () => {
    app.renderSheet();
    expect(doc.getElementById('excel-table').style.display).toBe('none');
    expect(doc.getElementById('excel-empty').style.display).toBe('');
    expect(status()).toBe('No data loaded');
  });

  it('renders headers, rows and the status line', () => {
    app.excelHeaders = ['Name', 'Value'];
    app.excelData = [['Ada', '1'], ['Bob', '2']];
    app.sheetName = 'People';
    app.renderSheet();
    expect(doc.getElementById('excel-table').style.display).toBe('');
    expect(doc.getElementById('sheet-badge').textContent).toBe('People');
    expect([...doc.querySelectorAll('#excel-head th')].map((t) => t.textContent))
      .toEqual(['#', 'Name', 'Value', '']);
    expect(doc.querySelectorAll('#excel-body tr')).toHaveLength(2);
    expect(status()).toBe('2 rows · 2 columns');
  });

  it('uses singular wording for a single row and column', () => {
    app.excelHeaders = ['Only'];
    app.excelData = [['x']];
    app.renderSheet();
    expect(status()).toBe('1 row · 1 column');
  });

  it('renders missing cells as blank', () => {
    app.excelHeaders = ['A', 'B'];
    app.excelData = [['only']];
    app.renderSheet();
    const cells = doc.querySelectorAll('#excel-body td[contenteditable]');
    expect(cells[1].textContent).toBe('');
  });
});

describe('updateHeader / updateCell', () => {
  it('updates a header and falls back to a default when blanked', () => {
    app.excelHeaders = ['A', 'B'];
    app.updateHeader(1, '  Renamed  ');
    expect(app.excelHeaders[1]).toBe('Renamed');
    app.updateHeader(1, '   ');
    expect(app.excelHeaders[1]).toBe('Column 2');
  });

  it('updates a cell value', () => {
    app.excelHeaders = ['A'];
    app.excelData = [['old']];
    app.updateCell(0, 0, 'new');
    expect(app.excelData[0][0]).toBe('new');
  });
});

describe('row and column mutations', () => {
  it('deletes a row and re-renders', () => {
    app.excelHeaders = ['A'];
    app.excelData = [['1'], ['2']];
    app.deleteRow(0);
    expect(app.excelData).toEqual([['2']]);
    expect(doc.querySelectorAll('#excel-body tr')).toHaveLength(1);
  });

  it('clears the sheet', () => {
    app.excelHeaders = ['A'];
    app.excelData = [['1']];
    app.clearSheet();
    expect(app.excelHeaders).toEqual([]);
    expect(app.excelData).toEqual([]);
    expect(status()).toBe('No data loaded');
    expect(doc.getElementById('toast-msg').textContent).toBe('Sheet cleared');
  });

  it('seeds default headers when adding the first empty row', () => {
    app.addEmptyRow();
    expect(app.excelHeaders).toEqual(['Name', 'Value', 'Notes']);
    expect(app.excelData).toEqual([['', '', '']]);
  });

  it('appends an empty row matching the existing columns', () => {
    app.excelHeaders = ['A', 'B'];
    app.excelData = [['1', '2']];
    app.addEmptyRow();
    expect(app.excelData[1]).toEqual(['', '']);
  });

  it('adds a column and pads existing rows', () => {
    app.excelHeaders = ['A'];
    app.excelData = [['1']];
    app.addColumn();
    expect(app.excelHeaders).toEqual(['A', 'Column 2']);
    expect(app.excelData[0]).toEqual(['1', '']);
    expect(doc.getElementById('toast-msg').textContent).toBe('Column added');
  });
});

describe('submitNewRow', () => {
  it('adds a row with the input value in the first column and clears the input', () => {
    app.excelHeaders = ['A', 'B'];
    doc.getElementById('new-row-input').value = '  hello  ';
    app.submitNewRow();
    expect(app.excelData).toEqual([['hello', '']]);
    expect(doc.getElementById('new-row-input').value).toBe('');
    expect(doc.getElementById('toast-msg').textContent).toBe('Row added');
  });

  it('creates default headers when the sheet is empty', () => {
    doc.getElementById('new-row-input').value = 'x';
    app.submitNewRow();
    expect(app.excelHeaders).toEqual(['Name', 'Value', 'Notes']);
    expect(app.excelData).toEqual([['x', '', '']]);
  });
});

describe('exportExcel', () => {
  it('warns when there is nothing to export', () => {
    app.exportExcel();
    expect(doc.getElementById('toast-msg').textContent).toBe('Nothing to export');
  });

  it('writes headers plus data to a workbook', () => {
    const calls = [];
    app.XLSX.utils.aoa_to_sheet = (aoa) => { calls.push(aoa); return { aoa }; };
    app.excelHeaders = ['A'];
    app.excelData = [['1']];
    app.exportExcel();
    expect(calls[0]).toEqual([['A'], ['1']]);
    expect(doc.getElementById('toast-msg').textContent).toBe('Exported successfully');
  });
});

describe('excel file input', () => {
  const upload = (contents = 'binary') => {
    const input = doc.getElementById('excel-input');
    const file = new app.File([contents], 'data.xlsx', { type: 'application/vnd.ms-excel' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new app.Event('change'));
    return new Promise((r) => setTimeout(r, 20));
  };

  it('loads rows, pads short rows and names blank headers', async () => {
    app.XLSX.utils.sheet_to_json = () => [['Name', ''], ['Ada'], ['Bob', 'x', 'extra']];
    await upload();
    expect(app.excelHeaders).toEqual(['Name', 'Column 2', 'Column 3']);
    expect(app.excelData).toEqual([['Ada', '', ''], ['Bob', 'x', 'extra']]);
    expect(doc.getElementById('toast-msg').textContent).toBe('Loaded "Sheet1" — 2 rows');
  });

  it('warns on an empty sheet', async () => {
    app.XLSX.utils.sheet_to_json = () => [];
    await upload();
    expect(doc.getElementById('toast-msg').textContent).toBe('Sheet is empty');
  });

  it('warns when the file cannot be parsed', async () => {
    app.XLSX.read = () => { throw new Error('bad file'); };
    await upload();
    expect(doc.getElementById('toast-msg').textContent).toBe('Could not read file');
  });

  it('does nothing without a file', () => {
    const input = doc.getElementById('excel-input');
    Object.defineProperty(input, 'files', { value: [], configurable: true });
    input.dispatchEvent(new app.Event('change'));
    expect(app.excelHeaders).toEqual([]);
  });
});
