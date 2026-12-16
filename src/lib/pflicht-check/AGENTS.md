# Pflicht-Check

- E-Rechnungspflicht-Check logic lives in src/lib/pflicht-check/engine.ts as pure functions taking `today`; "unsure" answers take the stricter branch only for deadlines (hinge facts like customer type, Kleinunternehmer, tax exemption, invoice amount yield a "klaerung" result instead) and answers are never stored. Why: legal deadlines must be testable and the check must never under-warn.
