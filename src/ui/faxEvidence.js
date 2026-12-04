// A measured OCR transcript and the SHA-256 of the exact synthetic page it describes.
import reads from './faxReads.json';

export function faxEvidence(result) {
  return Object.hasOwn(reads, result) ? reads[result] : null;
}
