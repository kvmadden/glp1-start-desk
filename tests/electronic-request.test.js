import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ElectronicRequest from '../src/ui/ElectronicRequest.jsx';
import { electronicEvidence, electronicMessages, matchElectronic, electronicReply } from '../src/ui/electronicRequest.js';
import data from '../src/data/desk.json';

const p = data.patients['G-301'];
const entry = { caseId: p.id, channel: 'Electronic', eventId: 'demo-req-1', checks: [], runoutDay: p.analysis.nextFillDay };
const messages = () => electronicMessages(p, entry);
const get = id => messages().find(m => m.id === id).message;
const match = (m, seen = []) => matchElectronic(p, entry, m, seen);

describe('fictional electronic request adapter', () => {
  it.each(['next','current'])('matches the explicit signed strength in %s order', result => {
    const order = get(result);
    expect(match(order).result).toBe(result);
    const { requestId, ...unlinked } = order;
    expect(match(unlinked).needsConfirmation).toBe(true);
    expect(match(unlinked).result).toBeNull();
    expect(matchElectronic(p, entry, unlinked, [], true).result).toBe(result);
    expect(electronicReply(p, entry, result).complete).toBe(true);
  });
  it.each([
    ['caseId','another-case'],['prescriberId','other-clinician'],['medication','other-product'],
    ['requestId','another-request'],['signed',false],['strength',5],['strength','0.5'],['unit','mL'],
    ['frequency','daily'],['messageId',''],['messageType','RxRenewalResponse'],
  ])('holds a discrepant %s for pharmacist review', (key,value) => {
    expect(match({...get('next'),[key]:value}).result).toBe('mismatch');
  });
  it('separates a delivery acknowledgement from prescribing evidence', () => {
    expect(match(get('ack')).result).toBe('ack');
    expect(electronicReply(p,entry,'ack').complete).toBe(false);
    expect(match({...get('ack'),requestId:undefined}).result).toBe('mismatch');
    expect(match({...get('ack'),caseId:'another-case'}).result).toBe('mismatch');
    expect(electronicReply(p,entry,'missing').complete).toBe(false);
  });
  it('matches a separately arriving electronic prescription to a fax only after review', () => {
    const fax = {...entry, channel:'Fax'};
    const inbox = electronicMessages(p,fax);
    expect(inbox.map(m => m.id)).toEqual(['next','current','mismatch']);
    const order = inbox[0].message;
    expect(order.requestId).toBeUndefined();
    expect(electronicEvidence(p,fax,'next')).toEqual({ messageId: order.messageId, requestId:null, manual:true });
    expect(matchElectronic(p,fax,order).needsConfirmation).toBe(true);
    expect(matchElectronic(p,fax,order,[],true).result).toBe('next');
    expect(matchElectronic(p,fax,{...order,caseId:'different'},[],true).result).toBe('mismatch');
    expect(matchElectronic(p,fax,get('next'),[],true).result).toBe('mismatch');
  });
  it('recognizes a matched denial and leaves patient follow-up open', () => {
    expect(get('denied').messageType).toBe('NewRxResponseDenied');
    expect(match(get('denied')).result).toBe('denied');
    expect(electronicReply(p,entry,'denied').complete).toBe(false);
  });
  it.each(['current', 'next'])('does not offer an enriched repeat delivery for a historic %s signed dose', result => {
    const legacy = { messageId: `demo-inbox/${p.id}/${result}`, requestId: entry.eventId, manual: false };
    expect(get(result).messageId).not.toBe(legacy.messageId);
    const saved = { ...entry, checks: [{ source: 'electronic', result, message: legacy }] };
    const markup = renderToStaticMarkup(React.createElement(ElectronicRequest, { p, handoff: { entry: saved } }));
    expect(markup).toContain('earlier review');
    expect(markup).not.toMatch(/Inspect repeat delivery|Quantity and refills|single-dose pen|Save message review/);
  });
  it('holds a mismatched response without changing a case and ignores a duplicate delivery', () => {
    expect(match(get('mismatch')).result).toBe('mismatch');
    const msg=get('next');
    expect(match(msg,[msg.messageId])).toMatchObject({duplicate:true,result:null});
    expect(matchElectronic(p,{...entry,channel:'Fax'},msg).result).toBe('mismatch');
    expect(match(null).result).toBe('mismatch');
    const held = get('mismatch');
    expect(match(held,[held.messageId]).duplicate).toBe(true);
    expect(electronicReply(p,entry,'unknown')).toBeNull();
  });
});
