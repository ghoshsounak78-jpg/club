import { describe, it, expect, beforeEach } from 'vitest';
import { loadApp, setValue } from './harness.js';

let win, app, doc;

beforeEach(() => {
  ({ win, app, doc } = loadApp());
});

const errorOf = (id) => doc.getElementById(id).textContent;

describe('switchTab', () => {
  it('shows the signup form and hides the login form', () => {
    app.switchTab('signup');
    expect(doc.getElementById('signup-form').classList.contains('hidden')).toBe(false);
    expect(doc.getElementById('login-form').classList.contains('hidden')).toBe(true);
    const tabs = doc.querySelectorAll('.auth-tab');
    expect(tabs[1].classList.contains('active')).toBe(true);
  });

  it('switches back to login and clears errors', () => {
    app.showError('login-error', 'boom');
    app.switchTab('login');
    expect(errorOf('login-error')).toBe('');
    expect(doc.getElementById('login-form').classList.contains('hidden')).toBe(false);
  });
});

describe('showError / clearErrors', () => {
  it('sets the message and the show class', () => {
    app.showError('signup-error', 'nope');
    const el = doc.getElementById('signup-error');
    expect(el.textContent).toBe('nope');
    expect(el.classList.contains('show')).toBe(true);
  });

  it('clears both error slots', () => {
    app.showError('login-error', 'a');
    app.showError('signup-error', 'b');
    app.clearErrors();
    expect(errorOf('login-error')).toBe('');
    expect(errorOf('signup-error')).toBe('');
    expect(doc.getElementById('login-error').classList.contains('show')).toBe(false);
  });
});

describe('doLogin', () => {
  it('rejects empty fields', () => {
    app.doLogin();
    expect(errorOf('login-error')).toBe('Please fill in all fields.');
    expect(app.currentUser).toBe(null);
  });

  it('rejects wrong credentials', () => {
    setValue(doc, 'login-username', 'star');
    setValue(doc, 'login-password', 'wrong');
    app.doLogin();
    expect(errorOf('login-error')).toBe('Incorrect username or password.');
  });

  it('logs in the demo user case-insensitively', () => {
    setValue(doc, 'login-username', '  StAr ');
    setValue(doc, 'login-password', 'star123');
    app.doLogin();
    expect(app.currentUser.username).toBe('star');
    expect(doc.getElementById('auth-overlay').style.display).toBe('none');
    expect(doc.getElementById('nav-avatar').textContent).toBe('S');
    expect(doc.getElementById('nav-username').textContent).toBe('Star User');
  });
});

describe('doSignup', () => {
  const fill = (name, u, p, c) => {
    setValue(doc, 'signup-name', name);
    setValue(doc, 'signup-username', u);
    setValue(doc, 'signup-password', p);
    setValue(doc, 'signup-confirm', c);
  };

  it('requires every field', () => {
    fill('', '', '', '');
    app.doSignup();
    expect(errorOf('signup-error')).toBe('Please fill in all fields.');
  });

  it('requires a password of at least 4 characters', () => {
    fill('Ada', 'ada', 'abc', 'abc');
    app.doSignup();
    expect(errorOf('signup-error')).toBe('Password must be at least 4 characters.');
  });

  it('requires matching passwords', () => {
    fill('Ada', 'ada', 'abcd', 'abce');
    app.doSignup();
    expect(errorOf('signup-error')).toBe('Passwords do not match.');
  });

  it('rejects a taken username regardless of case', () => {
    fill('Ada', 'STAR', 'abcd', 'abcd');
    app.doSignup();
    expect(errorOf('signup-error')).toBe('That username is already taken.');
  });

  it('registers and logs in a new user', () => {
    fill('Ada Lovelace', 'ada', 'abcd', 'abcd');
    app.doSignup();
    expect(app.users.map((u) => u.username)).toContain('ada');
    expect(app.currentUser.name).toBe('Ada Lovelace');
    expect(doc.getElementById('nav-avatar').textContent).toBe('A');
  });
});

describe('loginSuccess', () => {
  it('falls back to the username when no name is set', () => {
    app.loginSuccess({ username: 'bob', password: 'x' });
    expect(doc.getElementById('nav-avatar').textContent).toBe('B');
    expect(doc.getElementById('nav-username').textContent).toBe('bob');
  });
});

describe('doLogout', () => {
  it('resets the session and the login form', () => {
    setValue(doc, 'login-username', 'star');
    setValue(doc, 'login-password', 'star123');
    app.doLogin();
    app.doLogout();
    expect(app.currentUser).toBe(null);
    expect(doc.getElementById('auth-overlay').style.display).toBe('flex');
    expect(doc.getElementById('login-username').value).toBe('');
    expect(doc.getElementById('login-form').classList.contains('hidden')).toBe(false);
  });
});

describe('Enter key handling', () => {
  const pressEnter = () => doc.dispatchEvent(new app.KeyboardEvent('keydown', { key: 'Enter' }));

  it('submits the login form while the overlay is visible', () => {
    pressEnter();
    expect(errorOf('login-error')).toBe('Please fill in all fields.');
  });

  it('submits the signup form when that tab is active', () => {
    app.switchTab('signup');
    pressEnter();
    expect(errorOf('signup-error')).toBe('Please fill in all fields.');
  });

  it('does nothing once the overlay is hidden', () => {
    app.loginSuccess(app.users[0]);
    pressEnter();
    expect(errorOf('login-error')).toBe('');
  });

  it('ignores other keys', () => {
    doc.dispatchEvent(new app.KeyboardEvent('keydown', { key: 'a' }));
    expect(errorOf('login-error')).toBe('');
  });
});
