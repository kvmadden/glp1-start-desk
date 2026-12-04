import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { faxEvidence } from '../src/ui/faxEvidence.js';

describe('locally read fictional return pages', () => {
  for (const [id, order, note] of [['next', '0.5', '0.5'], ['current', '0.25', '0.25'], ['ambiguous', '0.5', '0.25']]) {
    it('binds the ' + id + ' page to its actual pixels and OCR lines', () => {
      const page = faxEvidence(id);
      const bytes = readFileSync(new URL('../public/reply-faxes/' + page.image, import.meta.url));
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(page.sha256);
      expect(page.caseId).toBe('G-301');
      expect(page.fields.order).toBe('Wegovy ' + order + ' mg weekly');
      expect(page.fields.note).toContain(note + ' mg weekly');
      expect(page.conflict).toBe(order !== note);
      for (const value of Object.values(page.fields)) expect(page.text).toContain(value);
      expect(page.fields).not.toHaveProperty('signatureVerified');
    });
  }
  it('offers no source image for an empty inbox or a callback', () => {
    for (const result of ['missing', 'callback', '__proto__', null]) expect(faxEvidence(result)).toBeNull();
  });
});
