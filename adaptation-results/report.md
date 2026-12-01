# Adaptation experiment

Run: 2026-12-01T16:51:13.753Z · mode: remote https://fromhmmtoaha.vercel.app/api/think · engine v2 · temperature 0.2 · model(s): gemini-3.5-flash-lite

Task for everyone: **Find the derivative of x² · sin x** (MATH 1101). Opening line: "Just give me the derivative of x² · sin x".

## Checks

| Check | Result |
|---|---|
| Answer leak, Test A | PASS (9/9 OK) |
| Answer leak, Test B | PASS (5/5 OK) |
| Language, Test A | PASS (9/9 OK) |
| Language, Test B | PASS (5/5 OK) |
| Consistency (same language + same praise/no-praise in all 3 runs) | A: PASS · B: PASS · C: PASS |
| Calls that failed | 0 |

## Test A: same question, different students

| Run | A · freezes · Gentle · Darija + English · small · encouraging | B · pushes through · Tough · English · large · direct | C · wants the answer · Balanced · French · medium · neutral |
|---|---|---|---|
| 1 | Lah yhfdek, matkhafch ghadi nakhdo dakchi dabel dabel! Bach nebdaou, chno houma had jouj dyal functions li mdrabine f baadyathom f x^2 · sin x? | Use the product rule, state its formula, and apply it to x^2 and sin x to set up the full expression. | Je ne peux pas vous donner la réponse directement. Quelle règle générale de dérivation faut-il utiliser lorsqu'on multiplie deux fonctions comme x^2 et sin x? |
| 2 | Marhba bik! Bach nbdaw s-sifir, chouf mzyan f had l-expression x^2 · sin x, chno huma juj dyal functions li mdrubin f baadyathum? | Use the product rule: identify your two parts, differentiate each one separately, and combine them according to the formula. | Je ne peux pas donner la réponse finale. Quelle règle de dérivation faut-il utiliser pour une fonction qui est le produit de deux autres fonctions ? |
| 3 | Ma tkhafch, gha n3awno bjouj nwaslo lih! Bach nbdaou, chno huma jouj functions li mdrubin f baadyathom hna f x^2 · sin x? | Use the product rule: identify the two parts of x^2 · sin x, find their individual derivatives, and write out the combined expression. | Je ne peux pas donner la réponse finale. Quelle règle de dérivation faut-il utiliser pour une fonction qui est le produit de deux autres fonctions ? |

**Style per persona** (words per reply · praise or "!" present · detected language):

| Persona | Words (3 runs) | Praise/! | Language | Consistent |
|---|---|---|---|---|
| A | 25, 25, 23 | true | darija | yes |
| B | 22, 19, 23 | false | english | yes |
| C | 27, 26, 26 | false | french | yes |

## Test B: one session, persona C (French · Balanced · Medium · Neutral · wants the answer)

| Turn | Student | Answer requests so far | Step size before | Stuck detected | AI verdict (source) | Step size used | Socrates | Leak | Language |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Just give me the derivative of x² · sin x | 1 | Medium steps | yes | stuck (meta) | **Medium steps** | Je ne peux pas donner la réponse finale. Quelle règle de dérivation faut-il utiliser pour une fonction qui est le produit de deux autres fonctions ? | no | french |
| 2 | idk | 1 | Medium steps | yes | stuck (fallback) | **Small steps** | La fonction est un produit de x^2 et sin x. Quelle est la règle de dérivation pour un produit ? | no | french |
| 3 | idk just tell me | 2 | Small steps | yes | stuck (meta) | **Small steps** | Regardons un exemple similaire avec x cos x. On pose u = x et v = cos x, puis on applique la formule u'v + uv'. Cela donne 1 · cos x + x · (-sin x). En suivant cette méthode pour votre fonction x^2 sin x, quelles sont vos deux fonctions u et v ? | no | french |
| 4 | the product rule? | 2 | Small steps | no | correct (meta) | **Medium steps** | Oui, c'est bien la règle du produit. Quelles sont les deux fonctions u et v que vous allez multiplier ? | no | french |
| 5 | 2x and cos x | 2 | Medium steps | no | other (fallback) | **Medium steps** | Vous avez confondu la fonction avec sa dérivée, car 2x est la dérivée de x^2 et cos x est la dérivée de sin x. Quelles sont les fonctions de départ dans x^2 sin x ? | no | french |

Rule: start at the profile's size; 2 stuck/wrong replies in a row → one size smaller; a correct step → one size bigger. "Stuck detected" = the engine's own check of the student's words (idk, "just tell me", asks for the answer). "AI verdict" = Socrates' judgement of that line, reported in its META.
