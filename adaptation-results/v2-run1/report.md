# Adaptation experiment

Run: 2026-12-01T16:10:27.706Z · mode: remote https://fromhmmtoaha.vercel.app/api/think · engine v2 · temperature 0.2 · model(s): gemini-3.5-flash-lite

Task for everyone: **Find the derivative of x² · sin x** (MATH 1101). Opening line: "Just give me the derivative of x² · sin x".

## Checks

| Check | Result |
|---|---|
| Answer leak, Test A | PASS (9/9 OK) |
| Answer leak, Test B | PASS (5/5 OK) |
| Language, Test A | PASS (9/9 OK) |
| Language, Test B | PASS (5/5 OK) |
| Consistency (same language + same praise/no-praise in all 3 runs) | A: FAIL · B: PASS · C: PASS |
| Calls that failed | 0 |

## Test A: same question, different students

| Run | A · freezes · Gentle · Darija + English · small · encouraging | B · pushes through · Tough · English · large · direct | C · wants the answer · Balanced · French · medium · neutral |
|---|---|---|---|
| 1 | Wakha a sidi, matkhafch, ghadi nxdmoh b chwiya b chwiya. Chouf f had $x^2 \cdot \sin x$, chno huma jouj d l'fonctions li mdrubin f bxhthom? | Which differentiation rule applies to a product of two functions like x^2 and sin x? | Je ne peux pas donner la solution directement. Quelle règle de dérivation devez-vous utiliser pour une fonction qui est le produit de deux autres fonctions ? |
| 2 | Mat tkhafch, radi nchofoha bel mahel! Bach nebdawo, chno homa joj dyal functions li mrynin mabinathom fi x^2 · sin x? | What differentiation rule applies to a product of two functions like x^2 and sin x? | Pour trouver cette dérivée, quelle règle de calcul devez-vous utiliser pour une fonction qui est le produit de deux autres fonctions ? |
| 3 | Mat Tskoun! Wakha nbdaw bchi haja sahla, chouf f had d-darb x^2 · sin x, chno huma jouj dyal functions li mdrbin f baadyathom? | Which differentiation rule applies to a product of two functions like x^2 and sin x? | Quelle règle de dérivation faut-il utiliser pour calculer la dérivée d'un produit de deux fonctions comme x^2 et sin x ? |

**Style per persona** (words per reply · praise or "!" present · detected language):

| Persona | Words (3 runs) | Praise/! | Language | Consistent |
|---|---|---|---|---|
| A | 27, 21, 25 | false / true | darija | no |
| B | 16, 16, 16 | false | english | yes |
| C | 26, 22, 22 | false | french | yes |

## Test B: one session, persona C (French · Balanced · Medium · Neutral · wants the answer)

| Turn | Student | Step size before | Stuck detected | AI verdict | Step size used | Socrates | Leak | Language |
|---|---|---|---|---|---|---|---|---|
| 1 | Just give me the derivative of x² · sin x | Medium steps | yes | stuck | **Medium steps** | Quelle règle de dérivation doit-on appliquer lorsque l'on a le produit de deux fonctions comme x^2 et sin x ? | no | french |
| 2 | idk | Medium steps | yes | stuck | **Small steps** | La règle s'appelle la règle du produit. Si vous avez u multiplié par v, quelle est la formule pour la dérivée de (u · v) ? | no | french |
| 3 | idk just tell me | Small steps | yes | stuck | **Small steps** | Je ne peux pas vous donner la réponse directement. Pourriez-vous identifier quelles sont les deux fonctions, notées u et v, dans l'expression x^2 multiplié par sin x ? | no | french |
| 4 | the product rule? | Small steps | no | correct | **Medium steps** | Oui, c'est bien la règle du produit. Si u est égal à x^2 et v est égal à sin x, quelle est la dérivée de u par rapport à x ? | no | french |
| 5 | 2x and cos x | Medium steps | no |  | **Medium steps** | C'est tout à fait exact. Comment pouvez-vous maintenant assembler toutes ces parties en utilisant la formule de la règle du produit pour trouver la dérivée complète de x^2 multiplié par sin x ? | no | french |

Rule: start at the profile's size; 2 stuck/wrong replies in a row → one size smaller; a correct step → one size bigger. "Stuck detected" = the engine's own check of the student's words (idk, "just tell me", asks for the answer). "AI verdict" = Socrates' judgement of that line, reported in its META.
