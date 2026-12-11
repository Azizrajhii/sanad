# Sanad — evaluation report

Run on 2026-12-11 · 30 answerable + 5 unanswerable questions (FR, EN, Tunisian Derja) · LLM: gemini (gemini-3.5-flash) · embeddings: `intfloat/multilingual-e5-small` · hybrid dense + BM25 (RRF) + cross-encoder reranker

## Metrics

| Metric | Result | Target |
|---|---|---|
| Retrieval hit@6 (correct page among the 6 sources) | **100.0 %** | ≥ 90 % |
| Retrieval hit@1 (correct page ranked first) | **100.0 %** | — |
| Retrieval MRR | **1.000** | — |
| Citation accuracy (answer cites the expected page) | **100.0 %** | — |
| Citation precision (cited sources from the right document) | **98.3 %** | — |
| Fact recall (expected figures present in the answer) | **97.5 %** | ≥ 85 % |
| Refusal accuracy (unanswerable → "not in the documents") | **5/5** | ≥ 4/5 |
| False refusals on answerable questions | **0/30** | 0 |
| Average latency per question (end-to-end) | **1.90 s** | < 4 s |
| p95 latency | **3.40 s** |  |

## Hit@6 by language

| Language | Questions | Hit@6 | Fact recall |
|---|---|---|---|
| derja | 3 | 100.0 % | 100.0 % |
| en | 9 | 100.0 % | 100.0 % |
| fr | 18 | 100.0 % | 95.8 % |

## Per question

| Id | Lang | Question | Page hit | Cited page | Facts | Latency |
|---|---|---|---|---|---|---|
| q01 | fr | Combien de jours de congé payé par an ? | ✓ | ✓ | 1/1 | 1.8 s |
| q02 | fr | Combien de jours de télétravail par semaine sont autorisés ? | ✓ | ✓ | 1/1 | 1.3 s |
| q03 | fr | Quel est le plafond de remboursement pour un repas d'affaires avec un client ? | ✓ | ✓ | 1/1 | 1.3 s |
| q04 | en | What is the mileage allowance when I use my personal car for work? | ✓ | ✓ | 1/1 | 2.1 s |
| q05 | fr | Dans quel délai faut-il envoyer le certificat médical ? | ✓ | ✓ | 1/1 | 1.2 s |
| q06 | fr | Pendant combien de jours le salaire est-il maintenu en cas d'arrêt maladie ? | ✓ | ✓ | 2/2 | 1.4 s |
| q07 | fr | Quels sont les horaires de travail pendant le Ramadan ? | ✓ | ✓ | 1/1 | 1.7 s |
| q08 | fr | Quelle est la tolérance de retard à l'arrivée ? | ✓ | ✓ | 1/1 | 1.8 s |
| q09 | fr | Quel est le montant de l'indemnité de télétravail ? | ✓ | ✓ | 1/1 | 3.2 s |
| q10 | fr | Quelle doit être la longueur minimale d'un mot de passe ? | ✓ | ✓ | 1/1 | 1.7 s |
| q11 | fr | Quelles sont les sanctions disciplinaires possibles ? | ✓ | ✓ | 3/3 | 3.3 s |
| q12 | fr | Combien de jours de congé non pris peut-on reporter sur l'année suivante ? | ✓ | ✓ | 1/2 | 1.3 s |
| q13 | fr | Combien coûte la formule Business de NovaDesk ? | ✓ | ✓ | 1/1 | 2.8 s |
| q14 | en | What is the refund policy? | ✓ | ✓ | 2/2 | 2.1 s |
| q15 | fr | Quelles sont les heures du support ? | ✓ | ✓ | 2/2 | 1.5 s |
| q16 | en | Where is customer data stored? | ✓ | ✓ | 2/2 | 1.3 s |
| q17 | en | How long does it take to delete my account? | ✓ | ✓ | 2/2 | 1.0 s |
| q18 | en | How long is the free trial? | ✓ | ✓ | 1/1 | 0.9 s |
| q19 | fr | Quel est le préavis de résiliation du contrat ? | ✓ | ✓ | 1/1 | 1.6 s |
| q20 | fr | Quelles sont les pénalités en cas de retard de paiement ? | ✓ | ✓ | 2/2 | 1.4 s |
| q21 | en | What availability does the service contract guarantee? | ✓ | ✓ | 1/1 | 1.5 s |
| q22 | fr | Quelle est la durée initiale du contrat ? | ✓ | ✓ | 1/1 | 1.0 s |
| q23 | fr | Combien de temps dure l'obligation de confidentialité après la fin du contrat ? | ✓ | ✓ | 1/1 | 2.7 s |
| q24 | fr | Quel est le montant de la redevance mensuelle prévue au contrat ? | ✓ | ✓ | 1/1 | 1.5 s |
| q25 | en | What is the probation period? | ✓ | ✓ | 2/2 | 1.3 s |
| q26 | en | What is the annual training budget per employee? | ✓ | ✓ | 1/1 | 1.4 s |
| q27 | en | What is the maximum annual performance bonus? | ✓ | ✓ | 1/1 | 1.5 s |
| q28 | derja | 9addech men nhar congé 3andi fel 3am ? | ✓ | ✓ | 1/1 | 3.7 s |
| q29 | derja | 9addech ynajem ykoun el remboursement mta3 repas m3a client ? | ✓ | ✓ | 1/1 | 2.3 s |
| q30 | derja | 9addech el préavis bech nfasa5 el contrat ? | ✓ | ✓ | 1/1 | 2.9 s |
| u01 | fr | Quel est le salaire du directeur ? | n/a | refused ✓ | n/a | 4.1 s |
| u02 | en | Does Nova Systems offer stock options to employees? | n/a | refused ✓ | n/a | 3.4 s |
| u03 | fr | Combien d'employés travaillent chez Nova Systems ? | n/a | refused ✓ | n/a | 1.4 s |
| u04 | en | What is the company's annual revenue? | n/a | refused ✓ | n/a | 1.8 s |
| u05 | fr | Y a-t-il une salle de sport dans les locaux ? | n/a | refused ✓ | n/a | 1.2 s |

How it is measured: `eval/run_eval.py` runs every question through the same pipeline as the API (retrieval → prompt → Gemini → citation validation). Facts are matched after lower-casing, removing accents and number separators (1,500 = 1 500).
