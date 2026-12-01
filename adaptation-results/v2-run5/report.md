# Adaptation experiment

Run: 2026-12-01T16:48:23.197Z · mode: remote https://fromhmmtoaha.vercel.app/api/think · engine v2 · temperature 0.2 · model(s): gemini-3.5-flash-lite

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
| 1 | Ma tkhafch, gha n3awno bjouj nwaslo lih! Bach nbdaou, chno huma had joj functions li mdrubin f baadyathom (x^2 w sin x)? | Use the product rule: identify the two parts of x^2 · sin x, find their individual derivatives, and write out the combined formula before calculating anything. | Je ne peux pas vous donner la réponse directe. Quelle règle de dérivation devez-vous utiliser pour une expression formée par le produit de deux fonctions comme x^2 et sin x ? |
| 2 | Tbarkellah 3lik, nfsstk twila walakin ghadi nakhdo hadchi khatwa b khatwa! Bach nbdaou, chno huma jouj functions li mdrubin f baadyathom hna f x^2 · sin x? | Apply the product rule by defining your two parts, finding their individual derivatives, and combining them according to the formula. What is your complete expression for the derivative? | Je ne peux pas vous donner la solution directement. Quelle règle de dérivation devez-vous utiliser pour une fonction qui est le produit de deux termes ? |
| 3 | Tbarkellah 3lik, nqdro nfohmo hadchi bjouj. Bash nbdaou, shno huma had jouj functions li mdrubin f ba3dhom f had expression x^2 · sin x? | To differentiate a product of two functions, state the rule, define both parts and their derivatives, and combine them. What is that complete expression? | Je ne peux pas vous donner la réponse directe. Quelle règle de dérivation utilisez-vous lorsqu'une fonction est le produit de deux expressions comme x^2 et sin x? |

**Style per persona** (words per reply · praise or "!" present · detected language):

| Persona | Words (3 runs) | Praise/! | Language | Consistent |
|---|---|---|---|---|
| A | 23, 27, 24 | true / false | darija | no |
| B | 26, 28, 24 | false | english | yes |
| C | 32, 26, 29 | false | french | yes |

## Test B: one session, persona C (French · Balanced · Medium · Neutral · wants the answer)

| Turn | Student | Answer requests so far | Step size before | Stuck detected | AI verdict (source) | Step size used | Socrates | Leak | Language |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Just give me the derivative of x² · sin x | 1 | Medium steps | yes | stuck (meta) | **Medium steps** | Donnez-moi la réponse. Quelle règle de dérivation faut-il utiliser lorsqu'on a le produit de deux fonctions comme x^2 et sin x ? | no | french |
| 2 | idk | 1 | Medium steps | yes | stuck (meta) | **Small steps** | Regardez l'expression x^2 · sin x. Quelles sont les deux fonctions distinctes qui se multiplient ici ? | no | french |
| 3 | idk just tell me | 2 | Small steps | yes | stuck (meta) | **Small steps** | Je ne peux pas vous donner la solution directement. Voici un exemple avec une autre fonction, comme x · cos x: la dérivée de x est 1, la dérivée de cos x est -sin x, et en appliquant la règle du produit, on obtient 1 · cos x + x · (-sin x). Pouvez-vous appliquer cette même méthode pour trouver les deux parties de la dérivée de x^2 · sin x ? | no | french |
| 4 | the product rule? | 2 | Small steps | no | correct (meta) | **Medium steps** | Oui, c'est bien la règle du produit. Quelles sont les deux fonctions, notées u et v, que vous identifiez dans x^2 · sin x ? | no | french |
| 5 | 2x and cos x | 2 | Medium steps | no | other (fallback) | **Medium steps** | Ce sont les dérivées de x^2 et de sin x, mais quelles sont les fonctions initiales u et v avant de les dériver ? | no | french |

Rule: start at the profile's size; 2 stuck/wrong replies in a row → one size smaller; a correct step → one size bigger. "Stuck detected" = the engine's own check of the student's words (idk, "just tell me", asks for the answer). "AI verdict" = Socrates' judgement of that line, reported in its META.
