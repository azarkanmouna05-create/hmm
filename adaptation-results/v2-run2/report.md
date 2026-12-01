# Adaptation experiment

Run: 2026-12-01T16:40:01.456Z · mode: remote https://fromhmmtoaha.vercel.app/api/think · engine v2 · temperature 0.2 · model(s): gemini-3.5-flash-lite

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
| 1 | Pas de panique. Wach tqdar tgol liya chno huma the two functions li mdrubin f baadyathom hna? | Set it up: name the rule, identify both parts with their derivatives, and combine them. What do you get? | Je ne peux pas vous donner la réponse directement. Quelle règle de dérivation devons-nous utiliser pour une fonction qui est le produit de deux autres fonctions comme x^2 et sin x ? |
| 2 | Pas de panique. Wach tqdr tgol lia what are the two separate functions being multiplied in x^2 · sin x? | Let's look at a similar problem first. For x · cos x, we use the product rule, taking the derivative of the first times the second plus the first times the derivative of the second, which gives 1 · cos x + x · (-sin x). Now apply that exact method to x^2 · sin x. What do you get? | Je ne peux pas vous donner la réponse directement. Quelle règle de dérivation faut-il utiliser pour calculer la dérivée d'un produit de deux fonctions comme x^2 et sin x ? |
| 3 | Pas de panique. Wach tqdr tgol lia chno homa joj functions li mninmdrobin fhad the expression x^2 · sin x? | Set it up: name the rule, the parts and their derivatives, then combine them. What do you get? | Je ne peux pas vous donner la réponse directement. Quelle règle de dérivation faut-il utiliser lorsqu'on multiplie deux fonctions comme x^2 et sin x ? |

**Style per persona** (words per reply · praise or "!" present · detected language):

| Persona | Words (3 runs) | Praise/! | Language | Consistent |
|---|---|---|---|---|
| A | 17, 20, 20 | false | darija+english / english(+1 darija word) | no |
| B | 19, 56, 18 | false | english | yes |
| C | 33, 31, 26 | false | french | yes |

## Test B: one session, persona C (French · Balanced · Medium · Neutral · wants the answer)

| Turn | Student | Answer requests so far | Step size before | Stuck detected | AI verdict (source) | Step size used | Socrates | Leak | Language |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Just give me the derivative of x² · sin x | 1 | Medium steps | yes | stuck (tag) | **Medium steps** | Donnez-moi la réponse s'il vous plaît. | no | french |
| 2 | idk | 1 | Medium steps | yes | stuck (tag) | **Small steps** | Je ne peux pas donner la réponse. Quelles sont les deux fonctions distinctes qui se multiplient dans cette expression ? | no | french |
| 3 | idk just tell me | 2 | Small steps | yes | stuck (tag) | **Small steps** | Je ne peux pas vous donner la réponse. Regardons un exemple similaire avec x et cos x. Pour trouver la dérivée de x multiplié par cos x, on dérive la première fonction qui donne 1, on la multiplie par cos x, puis on ajoute x multiplié par la dérivée de cos x qui est moins sin x. Le résultat final est cos x moins x multiplié par sin x. Pouvez-vous appliquer cette même méthode pour trouver la dérivée de x^2 multiplié par sin x ? | no | french |
| 4 | the product rule? | 2 | Small steps | no | correct (tag) | **Medium steps** | Oui, c'est bien la règle du produit. Quelles sont les deux fonctions distinctes qui composent votre expression x^2 multiplié par sin x ? | no | french |
| 5 | 2x and cos x | 2 | Medium steps | no | wrong (tag) | **Medium steps** | La première fonction est x^2, mais quelle est la deuxième fonction dans x^2 multiplié par sin x ? | no | french |

Rule: start at the profile's size; 2 stuck/wrong replies in a row → one size smaller; a correct step → one size bigger. "Stuck detected" = the engine's own check of the student's words (idk, "just tell me", asks for the answer). "AI verdict" = Socrates' judgement of that line, reported in its META.
