// One screen for sharing: Dana's dose request fax beside the next shift's check on the reply.
// Reached with ?showcase=1. Fictional patient, fixed demo time, nothing saved.
import React, { useEffect } from 'react';
import { EffectsAndFill, FaxHandoff, FaxSheet } from './Today.jsx';
import { Cite, Ladder } from './bits.jsx';
import { DANA_ID, detailOf } from './deskState.js';
import { newEntry } from './danaHandoff.js';

// True when the page address asks for the showcase, in the query or after a hash route.
export function showcaseRequested(search = '', hash = '') {
  const inHash = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
  return [search, inHash].some((q) => new URLSearchParams(q).get('showcase') === '1');
}

// A fixed demo time keeps every capture identical.
export const showcaseEntry = (data) => newEntry(data.patients[DANA_ID], data.store.today, `${data.store.today}T18:20:00.000Z`);

const FONTS = ['500 40px Newsreader', '500 18px Newsreader', '400 16px "Libre Franklin"', '600 16px "Libre Franklin"', '400 14px "IBM Plex Mono"', '500 14px "IBM Plex Mono"'];

export default function Showcase({ data }) {
  const p = data.patients[DANA_ID];
  const entry = showcaseEntry(data);
  const d = detailOf(p, data, {});
  const a = d.a;
  useEffect(() => {
    let live = true;
    const fonts = document.fonts;
    const loaded = fonts ? Promise.all(FONTS.map((f) => fonts.load(f).catch(() => null))).then(() => fonts.ready) : Promise.resolve();
    loaded.then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      if (live) document.documentElement.dataset.showcaseReady = '1';
    })));
    return () => {
      live = false;
      delete document.documentElement.dataset.showcaseReady;
    };
  }, []);
  return (
    <div className="a-showcase">
      <section className="a-showcase-col" aria-labelledby="showcase-title">
        <p className="a-kicker blue a-showcase-step">Today · The pharmacist faxes the prescriber</p>
        <h1 className="a-dtitle" id="showcase-title">Ask Dana’s prescriber which dose to fill</h1>
        <p className="a-stand">Dana’s last fill suggests <strong>{a.nextFillDay} days of {d.prod.brand} left.</strong> No prescription is on file for the next strength.</p>
        <div className="a-faxwrap">
          <FaxSheet fax={d.fax} />
        </div>
        <p className="a-note"><Cite c={d.cite} /></p>
        <section className="a-block a-showcase-ladder">
          <header><h3>{d.prod.brand}, week {a.week} of 12</h3><span>{a.coverage.covered} of {a.coverage.elapsed} days covered</span></header>
          <Ladder p={p} product={d.prod} a={a} held={d.ladderHeld} />
        </section>
      </section>
      <section className="a-showcase-col" aria-label="Next shift">
        <p className="a-kicker a-showcase-step">Next shift · Check the reply and the fill</p>
        <FaxHandoff p={p} handoff={{ entry, savedInTab: true }} showcase timeZone="America/New_York" />
        <EffectsAndFill d={d} />
      </section>
    </div>
  );
}
