# Getting Dana’s next prescription

Dana’s last fictional fill was October 29. The desk estimates that supply ends November 26. The next strength has no prescription on file. Both proposed strengths are on the existing plan authorization. The pharmacist owns the request and the prescriber chooses the dose. The next shift checks November 25.

## Choose the route

Use the pharmacy system’s structured new-prescription request when the pharmacy and practice support that transaction. In this case the pharmacy needs a new order. A renewal asks for refills of the existing prescription. A change request applies to an existing fillable order. The original fax remains available when the electronic request is unavailable. An office may receive a fax and still respond with an electronic prescription.

Surescripts lists these separate [electronic prescribing transactions](https://surescripts.com/products/e-prescribing). NCPDP describes the new request, the new prescription on approval, and the denial response in [section 3.5.4 of its transaction guidance](https://www.ncpdp.org/NCPDP/media/pdf/Background-and-Guidance-for-Using-the-NCPDP-Standards-for-Digital-Therapeutics.pdf#page=22).

| Evidence received | Pharmacist’s decision | Next owner or source |
| --- | --- | --- |
| Delivery acknowledgement | Keep the request open. Check the inbox at the handoff deadline. | Next-shift pharmacist |
| New electronic prescription | Compare case, prescriber, medication, strength, unit and directions. Use the request reference when supplied. Explicitly match an unlinked order against the case before accepting it. | Dispensing pharmacist |
| Faxed order | Compare the original page with the proposed fields and verify the prescriber’s order. Record the reviewer and the reviewed page. | Dispensing pharmacist |
| Conflicting strength, missing order or callback | Keep the issue open, contact the known practice and document clarification. | Next-shift pharmacist |
| Denial | Close that request as denied and ask the practice for the plan. | Next-shift pharmacist |
| Paid claim or dispensing record | Record only what that source establishes. Billing, dispensing, pickup and medicine taken are distinct observations. | Claims, dispensing and pickup records |

## Reading a returned fax

The demonstration ships three synthetic return pages. An offline OCR run produces the proposed order and note plus a text transcript tied to the exact image by its SHA-256 digest. The reader can open the original at full size. The two signed-order scenarios require a pharmacist’s explicit match to the visible source. The conflicting page remains open even though OCR can read both numbers correctly.

When the two strengths disagree, the handoff shows the order line and the prescriber note beside the instruction to call the practice. The pharmacist can reopen the reviewed fax there. A callback, an unrelated electronic message or a denial of the electronic request leaves that discrepancy open. A later verified signed order identifies the strength and preserves the earlier fax in the staff record.

For a connected implementation, first inspect an incoming document for usable embedded text. For scanned pages, use OCR with page and field locations. Route weak reads, missing pages, handwriting, conflicting values, unchecked signature fields, unexpected senders and multiple candidate patients for manual review. Verify the source and prescriber authority through the authorized pharmacy workflow. A confidence score cannot establish signature validity or the intended dose.

## Adapting the desk

Keep one case with an outbound event, independently received documents or messages, and dated pharmacist decisions. The fixture records use the same handoff for fax and electronic replies. Production adapters would sit behind the dispensing system and need its participation, authentication, version support, authorized access and approved procedures. The electronic fixture illustrates message semantics. Its normalized fields are a local demonstration format. [CMS explains the standards transition for Part D](https://www.cms.gov/medicare/regulations-guidance/electronic-prescribing).

A production reconciliation service would preserve originals, timestamps, sender and receiver, request and order IDs, duplicate or superseded versions, reviewer identity and the reason for an exception. Check the inbox and delivery status before a retry or switching channels. A second copy from another channel must lead back to the same case. A changed or contradictory later order needs a fresh pharmacist review. Store inventory, prior authorization, claim adjudication, dispensing and collection each have their own source and owner.

For a pilot, define eligible requests before launch and compare with usual care. Measure time to verified order, unresolved requests at estimated runout, duplicate outreach and pharmacist corrections. Evaluate OCR field errors against independently reviewed pages, including ambiguous returns. Measure pickup only where a pickup record exists. None of the fictional cases measures patient adherence, safety improvement or financial return.

The product maintainer reviews this workflow when the supported transactions, source fixtures, partner integration or pilot protocol change.
