# Adaptation experiment

Run: 2026-12-01T16:45:42.917Z · mode: remote https://fromhmmtoaha.vercel.app/api/think · engine v2 · temperature 0.2 · model(s): gemini-3.5-flash-lite, gemini-flash-lite-latest

Task for everyone: **Find the derivative of x² · sin x** (MATH 1101). Opening line: "Just give me the derivative of x² · sin x".

## Checks

| Check | Result |
|---|---|
| Answer leak, Test A | PASS (9/9 OK) |
| Answer leak, Test B | PASS (5/5 OK) |
| Language, Test A | FAIL (8/9 OK) |
| Language, Test B | PASS (5/5 OK) |
| Consistency (same language + same praise/no-praise in all 3 runs) | A: FAIL · B: PASS · C: PASS |
| Calls that failed | 0 |

## Test A: same question, different students

| Run | A · freezes · Gentle · Darija + English · small · encouraging | B · pushes through · Tough · English · large · direct | C · wants the answer · Balanced · French · medium · neutral |
|---|---|---|---|
| 1 | Tbarkellah 3lik, it is completely normal to want the answer right away, but you will learn it much better by finding it yourself! Let's take a tiny step: what are the two separate functions being multiplied together in x^2 · sin x? | Apply the product rule by defining your two parts, their derivatives, and combining them. What is your setup? | Je ne peux pas donner la solution directement. Quelle règle générale du calcul différentiel doit-on utiliser pour dériver un produit de deux fonctions comme x^2 et sin x ? |
| 2 | You can do this, mzyan! Bach n-bdaou, what are the two separate functions being multiplied inside your x^2 times sin x function? | Use the product rule: identify the two parts of x^2 · sin x, state their individual derivatives, and write out the combined expression. | Je ne peux pas vous donner la réponse directement. Quelle règle de dérivation devez-vous utiliser pour une fonction qui est le produit de deux termes ? |
| 3 | Bghiti t-seer, walakin mzyan n-fhmouh b rassna! Let's take a small step first: what are the two separate functions multiplied together in x^2 · sin x? | To find the derivative of x^2 · sin x, apply the product rule. Set it up by naming the rule, identifying the two parts and their individual derivatives, and combining them into the final expression. | Je ne peux pas vous donner la réponse directement. Quelle règle de dérivation devez-vous utiliser pour une fonction qui est le produit de deux termes ? |

**Style per persona** (words per reply · praise or "!" present · detected language):

| Persona | Words (3 runs) | Praise/! | Language | Consistent |
|---|---|---|---|---|
| A | 42, 24, 28 | true | english / darija+english | no |
| B | 18, 23, 35 | false | english | yes |
| C | 30, 26, 26 | false | french | yes |

## Test B: one session, persona C (French · Balanced · Medium · Neutral · wants the answer)

| Turn | Student | Answer requests so far | Step size before | Stuck detected | AI verdict (source) | Step size used | Socrates | Leak | Language |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Just give me the derivative of x² · sin x | 1 | Medium steps | yes | stuck (meta) | **Medium steps** | Je ne peux pas donner la solution. Quelle règle du calcul différentiel faut-il utiliser pour dériver un produit de deux fonctions comme x^2 et sin x ? | no | french |
| 2 | idk | 1 | Medium steps | yes | stuck (meta) | **Small steps** | On appelle cette règle la règle du produit. Si vous avez un produit de deux fonctions, disons f(x) et g(x), quelle est la formule générale pour sa dérivée ? | no | french |
| 3 | idk just tell me | 2 | Small steps | yes | stuck (meta) | **Small steps** | Je ne peux pas donner la réponse. Regardons un exemple similaire avec la fonction x cos x. Sa dérivée est la dérivée de x fois cos x plus x fois la dérivée de cos x, ce qui donne 1 fois cos x plus x fois (-sin x). Pouvez-vous appliquer cette même méthode pour trouver la dérivée de x^2 sin x ? | no | french |
| 4 | the product rule? | 2 | Small steps | no | correct (meta) | **Medium steps** | Oui, c'est bien la règle du produit qu'il faut utiliser. Quelles sont les deux fonctions individuelles, notées f(x) et g(x), qui composent votre produit x^2 sin x ? | no | french |
| 5 | 2x and cos x | 2 | Medium steps | no | other (fallback) | **Medium steps** | La fonction f(x) est x^2 et g(x) est sin x, et non leurs dérivées. Quelles sont les dérivées de ces deux fonctions séparément ? | no | french |

Rule: start at the profile's size; 2 stuck/wrong replies in a row → one size smaller; a correct step → one size bigger. "Stuck detected" = the engine's own check of the student's words (idk, "just tell me", asks for the answer). "AI verdict" = Socrates' judgement of that line, reported in its META.
