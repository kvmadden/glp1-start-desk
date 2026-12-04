import React from 'react';
import { faxEvidence } from './faxEvidence.js';

export function FaxSource({ p, result, onImageReady, showFields = true }) {
  const evidence = faxEvidence(result);
  if (!evidence || evidence.caseId !== p.id) return null;
  const src = new URL('reply-faxes/' + evidence.image, document.baseURI).href;
  return (
    <section aria-label="Returned fax source" className="a-fax-source">
      <figure>
        <a href={src} target="_blank" rel="noopener noreferrer" aria-label="Open full-size fictional fax in a new tab">
          <img key={evidence.sha256} src={src} alt={'Fictional returned fax for ' + p.name}
            width="880" height="980" onLoad={() => onImageReady?.(true)} onError={() => onImageReady?.(false)} />
        </a>
        <figcaption>Returned fax · 1 page</figcaption>
      </figure>
      <div>
        {showFields && <>
          <h4>Fields read from the fax</h4>
          <dl className="a-chart-notes">
            <div><dt>Order</dt><dd>{evidence.fields.order}</dd></div>
            <div><dt>Note</dt><dd>{evidence.fields.note}</dd></div>
          </dl>
          {evidence.conflict && <p className="a-source-line"><strong>Conflicting strengths.</strong> Confirm the intended dose with the prescriber.</p>}
        </>}
        <details className="a-method">
          <summary>Read the OCR transcript</summary>
          <p className="a-note">{evidence.engine} read this fictional page on the local machine during preparation. A pharmacist checks the case, order and signature against the page.</p>
          <pre>{evidence.text}</pre>
        </details>
      </div>
    </section>
  );
}

export default FaxSource;
