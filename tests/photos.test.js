import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadApp } from './harness.js';

let win, app, doc;

beforeEach(() => {
  ({ win, app, doc } = loadApp());
});

const flush = () => new Promise((r) => setTimeout(r, 20));
const imageFile = (name = 'a.png') => new app.File(['x'], name, { type: 'image/png' });

describe('showToast', () => {
  it('renders the message and icon and hides after 3s', () => {
    vi.useFakeTimers();
    try {
      app.showToast('Hello', '⭐');
      expect(doc.getElementById('toast-msg').textContent).toBe('Hello');
      expect(doc.getElementById('toast-icon').textContent).toBe('⭐');
      expect(doc.getElementById('toast').classList.contains('show')).toBe(true);
      vi.advanceTimersByTime(3000);
      expect(doc.getElementById('toast').classList.contains('show')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('defaults to the check icon', () => {
    app.showToast('Done');
    expect(doc.getElementById('toast-icon').textContent).toBe('✅');
  });
});

describe('updateStats', () => {
  it('reflects photo, row and column counts', () => {
    app.photos = [{ name: 'a', src: 'x' }, { name: 'b', src: 'y' }];
    app.excelHeaders = ['A', 'B'];
    app.excelData = [['1', '2']];
    app.updateStats();
    expect(doc.getElementById('photo-count').textContent).toBe('2');
    expect(doc.getElementById('row-count').textContent).toBe('1');
    expect(doc.getElementById('col-count').textContent).toBe('2');
  });
});

describe('handleFiles', () => {
  it('ignores an empty list', () => {
    app.handleFiles([]);
    expect(doc.getElementById('toast').classList.contains('show')).toBe(false);
  });

  it('reads files, renders the gallery and updates stats', async () => {
    app.handleFiles([imageFile('one.png'), imageFile('two.png')]);
    expect(doc.getElementById('toast-msg').textContent).toBe('2 photos uploaded');
    await flush();
    expect(app.photos).toHaveLength(2);
    expect(doc.getElementById('photo-count').textContent).toBe('2');
    expect(doc.querySelectorAll('.photo-card')).toHaveLength(2);
  });

  it('uses the singular form for one file', () => {
    app.handleFiles([imageFile()]);
    expect(doc.getElementById('toast-msg').textContent).toBe('1 photo uploaded');
  });
});

describe('renderGallery / removePhoto', () => {
  it('renders one card per photo with its name', () => {
    app.photos = [{ name: 'holiday.png', src: 'data:,' }];
    app.renderGallery();
    expect(doc.querySelector('.photo-name').textContent).toBe('holiday.png');
  });

  it('removes the photo at the given index', () => {
    app.photos = [{ name: 'a', src: 'data:,' }, { name: 'b', src: 'data:,' }];
    app.renderGallery();
    app.removePhoto(0);
    expect(app.photos.map((p) => p.name)).toEqual(['b']);
    expect(doc.querySelectorAll('.photo-card')).toHaveLength(1);
    expect(doc.getElementById('toast-msg').textContent).toBe('Photo removed');
  });
});

describe('upload area events', () => {
  it('toggles the drag-over class', () => {
    const area = doc.getElementById('upload-area');
    area.dispatchEvent(new app.Event('dragover', { bubbles: true, cancelable: true }));
    expect(area.classList.contains('drag-over')).toBe(true);
    area.dispatchEvent(new app.Event('dragleave'));
    expect(area.classList.contains('drag-over')).toBe(false);
  });

  it('accepts only images on drop', async () => {
    const area = doc.getElementById('upload-area');
    const evt = new app.Event('drop', { bubbles: true, cancelable: true });
    evt.dataTransfer = { files: [imageFile('ok.png'), new app.File(['x'], 'doc.txt', { type: 'text/plain' })] };
    area.dispatchEvent(evt);
    await flush();
    expect(area.classList.contains('drag-over')).toBe(false);
    expect(app.photos.map((p) => p.name)).toEqual(['ok.png']);
  });
});
