// Keys for registered nicks. The key pair is made here and the private half never leaves the
// browser unless you save its file. The server gets the public half. See server/nicks.go.
import { store } from './site.js';

const EC = { name: 'ECDSA', namedCurve: 'P-256' }, SHA = { name: 'ECDSA', hash: 'SHA-256' };
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const raw = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const all = () => store.get('keys', {});
const secret = (k) => crypto.subtle.importKey('pkcs8', raw(k.key), EC, false, ['sign']);

export const can = !!globalThis.crypto?.subtle;
export const keyFor = (nick) => (can && all()[nick.toLowerCase()]) || null;

// keep says whether the key is really stored. A private window can refuse.
function keep(k) { store.set('keys', { ...all(), [k.nick.toLowerCase()]: k }); return keyFor(k.nick)?.key === k.key; }
export function forget(nick) { const k = all(); delete k[nick.toLowerCase()]; store.set('keys', k); }

export async function make(nick) {
  const pair = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
  const k = { site: 'craiova.dev', nick, key: b64(await crypto.subtle.exportKey('pkcs8', pair.privateKey)), pub: b64(await crypto.subtle.exportKey('spki', pair.publicKey)) };
  return keep(k) ? k : null;
}

// prove signs a fresh challenge from the server. The text is the same as signedText in Go.
export async function prove(what, nick, k) {
  const { challenge } = await (await fetch('/api/chat/challenge', { cache: 'no-store' })).json();
  const text = `craiova.dev\n${what}\n${nick.toLowerCase()}\n${challenge}`;
  return { challenge, sig: b64(await crypto.subtle.sign(SHA, await secret(k), new TextEncoder().encode(text))) };
}

export function save(nick) {
  const k = keyFor(nick); if (!k) return false;
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(k, null, 2) + '\n'], { type: 'application/json' }));
  a.href = url; a.download = `craiova-${nick.replace(/[^\w-]/g, '_')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); return true;
}

// load takes a key file and gives back its nick, or null when it isn't one.
export async function load(file) {
  try {
    if (file.size > 4096) return null;
    const { site, nick, key, pub } = JSON.parse(await file.text());
    if (site !== 'craiova.dev' || typeof nick !== 'string' || typeof pub !== 'string') return null;
    await secret({ key }); return keep({ site, nick, key, pub }) ? nick : null;
  } catch { return null; }
}
