// The light / dark switch. Three radio buttons that the theme's CSS reads with :has(): "Auto" follows the
// system setting and the other two override it. That part needs no script.
//
// Remembering the choice does. These two scripts are the only ones in the page. They are fixed text (nothing
// from the PR or the model is ever put into them) and the page's Content-Security-Policy allows them by hash,
// so no other script can run even if something slipped past escaping.
import { createHash } from 'node:crypto';

export const MODES = ['auto', 'light', 'dark'];

// In <head>, before anything is drawn: apply a saved Light or Dark so the intro appears in it too.
export const headScript = "try{var m=localStorage.getItem('attn-mode');if(m==='light'||m==='dark')document.documentElement.dataset.mode=m}catch(e){}";

// At the end of <body>: show the saved choice on the switch, and save and apply each new one.
export const bodyScript = "(function(){var r=document.documentElement,s=null;try{s=localStorage.getItem('attn-mode')}catch(e){}"
  + "var c=document.getElementById('mode-'+s);if(c)c.checked=true;"
  + "document.querySelectorAll('input[name=mode]').forEach(function(i){i.addEventListener('change',function(){var m=i.id.slice(5);"
  + "if(m==='auto')delete r.dataset.mode;else r.dataset.mode=m;try{localStorage.setItem('attn-mode',m)}catch(e){}})})})()";

const hash = (script) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
// No network, no plugins, no forms; styles inline; only the two scripts above.
export const contentSecurityPolicy = `default-src 'none'; style-src 'unsafe-inline'; script-src ${hash(headScript)} ${hash(bodyScript)}; base-uri 'none'; form-action 'none'`;

export function modeSwitch(mode = 'auto') {
  if (!MODES.includes(mode)) throw new Error(`Unknown mode "${mode}". Use one of: ${MODES.join(', ')}.`);
  return `<fieldset class="mode"><legend>Appearance</legend>${MODES.map((m) => (
    `<input type="radio" name="mode" id="mode-${m}"${m === mode ? ' checked' : ''}><label for="mode-${m}">${m[0].toUpperCase()}${m.slice(1)}</label>`)).join('')}</fieldset>`;
}

export const css = `
.mode { display:flex; margin:0 0 6px; padding:3px; border:1px solid var(--line); border-radius:999px; background:var(--surface); min-width:0; }
.mode legend { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
.mode input { position:absolute; opacity:0; pointer-events:none; }
.mode label { flex:1; text-align:center; padding:3px 10px; border-radius:999px; font-size:var(--text-small); color:var(--muted); cursor:pointer; }
.mode input:checked + label { background:var(--ink); color:var(--bg); font-weight:600; }
.mode input:focus-visible + label { outline:2px solid var(--link); outline-offset:1px; }
`;
