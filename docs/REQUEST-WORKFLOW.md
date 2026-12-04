# Getting Dana’s next prescription

Dana’s last fictional fill was October 29. The desk estimates that supply ends November 26. The current prescription has zero refills. The pharmacy needs a signed prescription for either strength the prescriber chooses. Both proposed strengths are on the existing plan authorization. The pharmacist owns the request and the prescriber chooses the dose. The next shift checks November 25.

## Choose the route

Use the pharmacy system’s structured new-prescription request when the pharmacy and practice support that transaction. In this case the pharmacy needs a new order. A renewal asks for refills of the existing prescription. A change request applies to an existing fillable order. The original fax remains available when the electronic request is unavailable. An office may receive a fax and still respond with an electronic prescription.

Surescripts lists these separate [electronic prescribing transactions](https://surescripts.com/products/e-prescribing). NCPDP describes the new request, the new prescription on approval, and the denial response in [section 3.5.4 of its transaction guidance](https://www.ncpdp.org/NCPDP/media/pdf/Background-and-Guidance-for-Using-the-NCPDP-Standards-for-Digital-Therapeutics.pdf#page=22).

| Evidence received | Pharmacist’s decision | Next owner or source |
| --- | --- | --- |
| Delivery acknowledgement | Keep the request open. Check the inbox at the handoff deadline. | Next-shift pharmacist |
| New electronic prescription | Match the case, prescriber and listed injection pen. Check strength, volume, route, weekly directions, quantity and refills. Use a supplied request reference. An unlinked order requires an explicit pharmacist match. | Dispensing pharmacist verifies the full prescription before filling. |
| Faxed order | Compare the signed dose decision with the original page. Record the reviewer and the page. The dispensing pharmacist checks the full prescription and clarifies missing details such as quantity. | Dispensing pharmacist |
| Conflicting strength, missing order or callback | Keep the issue open, contact the known practice and document clarification. | Next-shift pharmacist |
| Empty electronic inbox | Record the staff check and its time. Keep watching for the signed order. | Next-shift pharmacist |
| Denial | Keep the denial with the original request. Record any clinic call. A separate new prescription can arrive in either inbox before or after the call. | Next-shift pharmacist |
| Paid claim or dispensing record | Record only what that source establishes. Billing, dispensing, pickup and medicine taken are distinct observations. | Claims, dispensing and pickup records |

The denied response is called `NewRxResponseDenied` in [NCPDP SCRIPT implementation recommendations, section 4.4.1](https://www.ncpdp.org/NCPDP/media/pdf/SCRIPT-Implementation-Recommendations.pdf#page=27). The product uses fixed fictional messages. Its electronic injection pens use the presentations in the [Wegovy prescribing information](https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/218316s007lbl.pdf#page=1).

## Reading a returned fax

The demonstration ships three synthetic return pages. An offline OCR run produces the proposed order and note plus a text transcript tied to the exact image by its SHA-256 digest. The reader can open the original at full size. The two signed-order scenarios require a pharmacist’s explicit match to the visible source. A checked “keep current dose” box leaves the request for a signed prescription open. The signed example pages confirm the dose and omit quantity, so the worklist keeps full prescription verification open. The conflicting page remains open even though OCR can read both numbers correctly.

When the two strengths disagree, the handoff shows the order line and the prescriber note beside the instruction to call the practice. The pharmacist can reopen the reviewed fax there. A callback, an unrelated electronic message or a denial of the electronic request leaves that discrepancy open. A later signed dose instruction can clarify the strength. The staff record retains the earlier fax. Before accepting a separate electronic prescription, the pharmacist matches it to the case and compares it with the signed dose. A different strength keeps the case open for clarification.

For a connected implementation, first inspect an incoming document for usable embedded text. For scanned pages, use OCR with page and field locations. Route weak reads, missing pages, handwriting, conflicting values, unchecked signature fields, unexpected senders and multiple candidate patients for manual review. Verify the source and prescriber authority through the authorized pharmacy workflow. A confidence score cannot establish signature validity or the intended dose.

## Returning to the worklist

The worklist uses the last reviewed evidence to show the next pharmacist’s task. A logged request moves to the reply-check date. A signed dose-only page stays under prescription verification. A matching, fully specified electronic order moves the case to a dispensing-record check. Historic dose-only electronic entries keep their original meaning when reopened.

A follow-up starts on the simulated shift when its evidence arrives. For stock, a supplier order starts a receiving check. For prior authorization, a fax starts a plan-response check. The next shift can match the supplied fictional receiving record or plan decision to resolve that specific barrier. Cost and eligibility remain open when the supplied evidence gives no confirmed price or decision. The staff history retains the earlier outreach and subsequent checks.

## Adapting the desk

Keep one case with an outbound event, independently received documents or messages, and dated pharmacist decisions. The fixture records use the same handoff for fax and electronic replies. Production adapters would sit behind the dispensing system and need its participation, authentication, version support, authorized access and approved procedures. The electronic fixture illustrates message semantics. Its normalized fields are a local demonstration format. [CMS explains the standards transition for Part D](https://www.cms.gov/medicare/regulations-guidance/electronic-prescribing).

A production reconciliation service would preserve originals, timestamps, sender and receiver, request and order IDs, duplicate or superseded versions, reviewer identity and the reason for an exception. Check the inbox and delivery status before a retry or switching channels. A second copy from another channel must lead back to the same case. A changed or contradictory later order needs a fresh pharmacist review. Store inventory, prior authorization, claim adjudication, dispensing and collection each have their own source and owner.

For a pilot, define eligible requests before launch and compare with usual care. Measure time to verified order, unresolved requests at estimated runout, duplicate outreach and pharmacist corrections. Evaluate OCR field errors against independently reviewed pages, including ambiguous returns. Measure pickup only where a pickup record exists. None of the fictional cases measures patient adherence, safety improvement or financial return.

The product maintainer reviews this workflow when the supported transactions, source fixtures, partner integration or pilot protocol change.
