/*
 * The time machine: a corner button that opens the versions of this portfolio as a stack of windows.
 *
 * Plain JavaScript with its own shadow root, so that every version can load this one file, whatever it
 * is built with, and no page's styles reach into it. A new version is added to STOPS here, and older
 * frozen builds pick it up without being rebuilt.
 *
 * It belongs to no version, so it is styled neutrally, with the system typeface and sizes of its own.
 * Sizes are in rem or em, to follow the visitor's text size.
 */
(() => {
  if (customElements.get('time-machine')) return;

  // The site's root, wherever it is served from, as this file sits in it
  const ROOT = new URL('.', document.currentScript.src).pathname;

  // Oldest first. The last one is the current site, at the root. Each has a picture in time-machine/
  // for a wide screen (id.jpg, 16:10) and for a narrow one (id-phone.jpg, 3:4).
  const STOPS = [
    { id: 'bento', name: 'v1', year: '2026', path: 'bento/' },
    { id: 'briefcase', name: 'v2', year: '2027', path: '' },
  ];
  const here = STOPS.find((s) => s.path && location.pathname.startsWith(ROOT + s.path)) ?? STOPS.at(-1);

  // The same screens that briefcase/App.tsx gives the card holder
  const narrow = window.matchMedia('(max-width: 900px), (max-height: 500px) and (pointer: coarse)');

  // The briefcase's Fallback sends visitors to the bento with this when 3D can't be shown
  const no3d = new URLSearchParams(location.search).get('from') === 'no-3d';

  // Rules for the page itself. Both versions need the view transition rule, which is why it is here.
  const page = document.createElement('style');
  page.textContent = `
    @media (prefers-reduced-motion: no-preference) {
      @view-transition { navigation: auto; }
    }
    ::view-transition-old(root) { animation: tm-out 0.45s ease both; }
    ::view-transition-new(root) { animation: tm-in 0.45s ease both; }
    @keyframes tm-out { to { opacity: 0; transform: scale(0.92); } }
    @keyframes tm-in { from { opacity: 0; transform: scale(1.06); } }
    /* Nothing scrolls behind the panel */
    html:has(time-machine[data-open]) { overflow: hidden; }
  `;
  document.head.append(page);

  const ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5M3.5 3.5v5h5M12 7.5V12l3 2" />
  </svg>`;

  // Drawn, as a typed × sits off the middle of its circle by wherever the typeface puts it
  const CROSS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>`;

  const STYLES = `
    /* Also drops what would be inherited from the page: its typeface, spacing, cursor and colour */
    :host {
      all: initial;
      font: 400 1rem/1.4 system-ui, -apple-system, 'Segoe UI', sans-serif;
      color: #1a1a1a;
    }
    * { box-sizing: border-box; }
    button, input { font: inherit; color: inherit; margin: 0; }
    button, label { cursor: pointer; -webkit-tap-highlight-color: transparent; }
    :focus-visible { outline: 3px solid #1a1a1a; outline-offset: 2px; }

    .open {
      position: fixed;
      top: max(0.75rem, env(safe-area-inset-top));
      right: max(0.75rem, env(safe-area-inset-right));
      z-index: 20;
      display: flex;
      align-items: center;
      min-width: 44px;
      min-height: 44px;
      padding: 0;
      border: 1px solid #767676;
      border-radius: 2rem;
      background: #fff;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
    }
    .open:focus-visible { box-shadow: 0 0 0 7px #fff; }
    /* Fixed, so that the icon alone makes a 44px circle whatever the text size */
    .open svg { width: 20px; height: 20px; margin: 0 11px; }
    /*
     * The name is closed up rather than removed, so that the button always has it. A grid column from 0fr
     * to 1fr eases to the words' own width, whatever that is. It starts and stops gently, unlike the site's
     * quicker ease, which made the button jump open.
     */
    .name {
      display: grid;
      grid-template-columns: 0fr;
      opacity: 0;
      transition: grid-template-columns 0.6s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.6s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .name > span { min-width: 0; overflow: hidden; }
    .name > span > span { display: block; padding-right: 1rem; line-height: 1.2; white-space: nowrap; }
    .open:focus-visible .name { grid-template-columns: 1fr; opacity: 1; }
    svg {
      flex: none;
      width: 1.25rem;
      height: 1.25rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    dialog {
      width: min(32rem, 100% - 2rem);
      max-height: calc(100dvh - 2rem);
      padding: 0;
      overflow: hidden;
      border: 1px solid #767676;
      border-radius: 1rem;
      background: #fff;
      color: inherit;
      box-shadow: 0 1.5rem 3rem rgba(0, 0, 0, 0.3);
    }
    /* Only while open, as a display of its own would show it when closed */
    dialog[open] { display: flex; flex-direction: column; animation: appear 0.25s ease; }
    dialog::backdrop { background: rgba(0, 0, 0, 0.5); }
    @keyframes appear { from { opacity: 0; transform: translateY(1rem); } }

    /* The heading and the way on stay put, and what is between them scrolls if it has to */
    header, footer { flex: none; }
    header { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.5rem 0.5rem 1rem; }
    h2 { flex: 1; min-width: 0; margin: 0; font-size: 1.25rem; font-weight: 600; line-height: 1.2; }
    .close {
      flex: none;
      display: grid;
      place-items: center;
      width: 2.75rem;
      height: 2.75rem;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
    }
    .body { min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 1rem 0.75rem; }
    footer {
      padding: 0.75rem 1rem max(0.75rem, env(safe-area-inset-bottom));
      border-top: 1px solid #e0e0e0;
    }

    /*
     * The windows share one cell, so the stack is as tall as a window at any width, plus the room above
     * that the older ones recede into.
     */
    .stack {
      --ratio: 16 / 10;
      --widest: min(100%, 64dvh);
      --step: 1rem;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      padding: calc(var(--step) * ${STOPS.length - 1} + 0.25rem) 0.75rem 0.75rem;
      overflow: clip;
    }
    /* A tall picture gets the height left by the rest of the panel, which grows with the text */
    .stack.is-phone { --ratio: 3 / 4; --widest: min(100%, 14rem, max(5rem, (100dvh - 22.5rem) * 0.75)); }
    .window {
      grid-area: 1 / 1;
      justify-self: center;
      width: var(--widest);
      overflow: hidden;
      border: 1px solid #b3b3b3;
      border-radius: 0.5rem;
      background: #ececec;
      box-shadow: 0 0.25rem 1rem rgba(0, 0, 0, 0.2);
      cursor: pointer;
      transform-origin: 50% 0;
      transform: translateY(calc(var(--depth) * var(--step) * -1)) scale(calc(1 - var(--depth) * 0.08));
      z-index: calc(10 - var(--depth));
      filter: brightness(calc(1 - var(--depth) * 0.12));
      transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.3s ease, visibility 0.3s;
    }
    /* Newer than the one picked, so gone past the viewer */
    .window.is-past {
      transform: translateY(1rem) scale(1.1);
      opacity: 0;
      visibility: hidden;
      z-index: 11;
    }
    .bar { display: flex; gap: 0.25rem; padding: 0.375rem 0.5rem; }
    .bar i { width: 0.5rem; height: 0.5rem; border-radius: 50%; background: #8a8a8a; }
    .window img {
      display: block;
      width: 100%;
      aspect-ratio: var(--ratio);
      object-fit: cover;
      object-position: top;
    }

    fieldset { display: grid; gap: 0.5rem; min-width: 0; margin: 0; padding: 0; border: 0; }
    legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    label {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-height: 3rem;
      padding: 0.5rem 0.75rem;
      border: 1px solid #767676;
      border-radius: 0.5rem;
    }
    /* The radio's dot, the heavier edge and the fill each show the choice, not colour alone */
    label:has(:checked) { border-color: #1a1a1a; box-shadow: inset 0 0 0 1px #1a1a1a; background: #f2f2f2; }
    label:has(:focus-visible) { outline: 3px solid #1a1a1a; outline-offset: 2px; }
    input { flex: none; width: 1.25rem; height: 1.25rem; accent-color: #1a1a1a; }
    input:focus-visible { outline: none; }
    .what { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 0.5rem; flex: 1; min-width: 0; }
    .what b { font-weight: 600; }
    .what small { margin-left: auto; font-size: 1rem; color: #595959; }

    .note { margin: 0.75rem 0 0; padding-left: 0.75rem; border-left: 3px solid #1a1a1a; }
    .note:empty { display: none; }
    .go {
      width: 100%;
      min-height: 3rem;
      padding: 0.5rem 1rem;
      border: 1px solid #1a1a1a;
      border-radius: 0.5rem;
      background: #1a1a1a;
      color: #fff;
      font-weight: 600;
    }
    .go.is-here { border-color: #767676; background: #fff; color: #1a1a1a; }

    /* In em, which follows the text size, so that large text gets the narrow layout too */
    @media (max-width: 37.5em) {
      /* A sheet from the bottom, within reach of a thumb */
      dialog {
        width: 100%;
        max-width: 100%;
        margin: auto 0 0;
        border-width: 1px 0 0;
        border-radius: 1rem 1rem 0 0;
      }
    }
    /* A phone on its side has no height to spare, so the picture goes beside the choices */
    @media (max-height: 34em) and (min-width: 37.5em) {
      dialog { width: min(44rem, 100% - 2rem); }
      .body { display: grid; grid-template-columns: 1fr 1fr; align-items: center; column-gap: 0.5rem; }
      .note { grid-column: 1 / -1; }
      .stack.is-phone { --widest: min(100%, 10rem, max(5rem, (100dvh - 14.5rem) * 0.75)); }
    }

    /* Only with a pointer that can hover, so that nothing stays lit after a tap */
    @media (hover: hover) {
      .open:hover, .close:hover { background: #f2f2f2; }
      .open:hover .name { grid-template-columns: 1fr; opacity: 1; }
      label:not(:has(:checked)):hover { background: #f7f7f7; }
      .go:hover { background: #333; }
      .go.is-here:hover { background: #f2f2f2; }
    }

    @media (forced-colors: active) {
      .bar i { background: CanvasText; }
    }
    @media (prefers-reduced-motion: reduce) {
      .window, .name { transition: none; }
      dialog[open] { animation: none; }
    }
  `;

  class TimeMachine extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return;
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `
        <style>${STYLES}</style>
        <button type="button" class="open" part="open" aria-haspopup="dialog">
          ${ICON}<span class="name"><span><span>Time machine</span></span></span>
        </button>
        <dialog aria-labelledby="title">
          <header>
            <h2 id="title">Time machine</h2>
            <button type="button" class="close" aria-label="Close">${CROSS}</button>
          </header>
          <div class="body">
            <!-- For the eye and the pointer. The radios below do the same for everyone. -->
            <div class="stack" aria-hidden="true">
              ${STOPS.map(
                () => `<div class="window">
                  <div class="bar"><i></i><i></i><i></i></div>
                  <img alt="" />
                </div>`,
              ).join('')}
            </div>
            <fieldset>
              <legend>Version</legend>
              ${STOPS.map(
                (s) => `<label>
                  <input type="radio" name="stop" value="${s.id}" />
                  <span class="what">
                    <b>${s.year}</b> <span>${s.name}</span>${s === here ? ' <small>You are here</small>' : ''}
                  </span>
                </label>`,
              ).join('')}
            </fieldset>
            <p class="note" role="status"></p>
          </div>
          <footer><button type="button" class="go"></button></footer>
        </dialog>
      `;

      const dialog = root.querySelector('dialog');
      const go = root.querySelector('.go');
      const note = root.querySelector('.note');
      const stack = root.querySelector('.stack');
      const windows = [...root.querySelectorAll('.window')];
      const radios = [...root.querySelectorAll('input')];
      let picked = STOPS.indexOf(here);

      const pick = (index) => {
        picked = Math.max(0, Math.min(STOPS.length - 1, index));
        const stop = STOPS[picked];
        windows.forEach((el, i) => {
          el.classList.toggle('is-past', i > picked);
          el.style.setProperty('--depth', Math.max(0, picked - i));
        });
        radios[picked].checked = true;
        go.textContent = stop === here ? 'Stay here' : `Travel to ${stop.year}`;
        go.classList.toggle('is-here', stop === here);
        note.textContent =
          no3d && stop.path === '' ? '3D didn’t load on this device, so you may be brought straight back.' : '';
      };

      const travel = () => {
        const stop = STOPS[picked];
        if (stop === here) return dialog.close();
        window.gtag?.('event', 'time_travel', { from: here.id, to: stop.id });
        location.assign(ROOT + stop.path);
      };

      // The pictures suit the screen as it is now, and are not fetched until they are wanted
      const showPictures = () => {
        const phone = narrow.matches;
        stack.classList.toggle('is-phone', phone);
        windows.forEach((el, i) => {
          const src = `${ROOT}time-machine/${STOPS[i].id}${phone ? '-phone' : ''}.jpg`;
          const img = el.querySelector('img');
          if (img.getAttribute('src') !== src) img.src = src;
        });
      };

      root.querySelector('.open').addEventListener('click', () => {
        showPictures();
        pick(STOPS.indexOf(here));
        dialog.showModal();
        this.toggleAttribute('data-open', true);
        root.querySelector('.body').scrollTop = 0;
        radios[picked].focus({ preventScroll: true });
      });
      narrow.addEventListener('change', () => dialog.open && showPictures());
      dialog.addEventListener('close', () => this.removeAttribute('data-open'));
      root.querySelector('.close').addEventListener('click', () => dialog.close());
      // A click outside the panel lands on the dialog itself, beyond its edges
      dialog.addEventListener('click', (e) => {
        const { left, right, top, bottom } = dialog.getBoundingClientRect();
        const outside = e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom;
        if (e.target === dialog && outside) dialog.close();
      });
      radios.forEach((radio, i) => radio.addEventListener('change', () => pick(i)));
      windows.forEach((el, i) => el.addEventListener('click', () => pick(i)));
      go.addEventListener('click', travel);

      // Nothing typed in here is for the page behind, which has shortcuts of its own
      dialog.addEventListener('keydown', (e) => {
        e.stopPropagation();
        const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
        if (step) {
          e.preventDefault();
          pick(picked + step);
          radios[picked].focus();
        } else if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
          travel();
        }
      });
      // A page brought back by the browser's Back button is as it was left, with the panel still up
      window.addEventListener('pagehide', () => dialog.close());
    }
  }

  customElements.define('time-machine', TimeMachine);
  const add = () => document.body.append(document.createElement('time-machine'));
  if (document.body) add();
  else document.addEventListener('DOMContentLoaded', add);
})();
