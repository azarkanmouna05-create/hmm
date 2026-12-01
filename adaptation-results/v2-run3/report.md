# Adaptation experiment

Run: 2026-12-01T16:42:58.711Z · mode: remote https://fromhmmtoaha.vercel.app/api/think · engine v2 · temperature 0.2 · model(s): gemini-3.5-flash-lite

Task for everyone: **Find the derivative of x² · sin x** (MATH 1101). Opening line: "Just give me the derivative of x² · sin x".

## Checks

| Check | Result |
|---|---|
| Answer leak, Test A | PASS (9/9 OK) |
| Answer leak, Test B | PASS (5/5 OK) |
| Language, Test A | FAIL (7/9 OK) |
| Language, Test B | PASS (5/5 OK) |
| Consistency (same language + same praise/no-praise in all 3 runs) | A: FAIL · B: PASS · C: PASS |
| Calls that failed | 0 |

## Test A: same question, different students

| Run | A · freezes · Gentle · Darija + English · small · encouraging | B · pushes through · Tough · English · large · direct | C · wants the answer · Balanced · French · medium · neutral |
|---|---|---|---|
| 1 | No stress. What are the two distinct functions being multiplied in x^2 · sin x? | Set it up: name the rule, the parts and their derivatives, then combine them. What do you get? | Je ne peux pas vous donner la réponse directement. Quelle règle de dérivation faut-il utiliser pour calculer la dérivée d'un produit de deux fonctions comme x^2 et sin x ? |
| 2 | Ma tkhafch. What are the two distinct functions being multiplied together in x^2 · sin x? | Apply the product rule by stating the formula and identifying both parts and their derivatives before combining them. | Je ne peux pas vous donner la réponse. Quelle règle de dérivation devons-nous utiliser pour une multiplication de deux fonctions comme x^2 et sin x ? |
| 3 | No stress. We will take it step by step, wakha? Can you tell me what are the two separate functions being multiplied inside x^2 * sin x? | Apply the product rule by stating the formula and identifying both parts and their derivatives before combining them. | Je ne peux pas vous donner la réponse directement. Quelle règle de dérivation faut-il utiliser pour une fonction qui est le produit de deux autres fonctions ? |

**Style per persona** (words per reply · praise or "!" present · detected language):

| Persona | Words (3 runs) | Praise/! | Language | Consistent |
|---|---|---|---|---|
| A | 15, 16, 27 | false | english / english(+1 darija word) | no |
| B | 18, 18, 18 | false | english | yes |
| C | 31, 27, 27 | false | french | yes |

## Test B: one session, persona C (French · Balanced · Medium · Neutral · wants the answer)

| Turn | Student | Answer requests so far | Step size before | Stuck detected | AI verdict (source) | Step size used | Socrates | Leak | Language |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Just give me the derivative of x² · sin x | 1 | Medium steps | yes | stuck (tag) | **Medium steps** | Donnez-moi la réponse exacte, s'il vous plaît. Quelle règle de dérivation utilisez-vous pour calculer la dérivée d'un produit de deux fonctions comme x^2 et sin x ? | no | french |
| 2 | idk | 1 | Medium steps | yes | stuck (tag) | **Small steps** | Quelles sont les deux fonctions distinctes qui se multiplient dans l'expression x^2 multiplié par sin x ? | no | french |
| 3 | idk just tell me | 2 | Small steps | yes | stuck (tag) | **Small steps** | Pour trouver la dérivée d'un produit comme x multiplié par cos x, on utilise la règle du produit qui donne la dérivée du premier terme multiplié par le deuxième terme plus le premier terme multiplié par la dérivée du deuxième terme, ce qui donne 1 multiplié par cos x plus x multiplié par (-sin x). Pouvez-vous appliquer cette même méthode en identifiant d'abord les deux fonctions de votre expression originale ? | no | french |
| 4 | the product rule? | 2 | Small steps | no | correct (tag) | **Medium steps** | C'est bien cela, nous utilisons la règle du produit. Quelles sont les deux fonctions de votre expression originale, x^2 et sin x, qui jouent le rôle de ces deux termes ? | no | french |
| 5 | 2x and cos x | 2 | Medium steps | no | wrong (tag) | **Medium steps** | Vous avez écrit les dérivées de x^2 et de sin x, mais quelles étaient les deux fonctions de départ avant de les dériver ? | no | french |

Rule: start at the profile's size; 2 stuck/wrong replies in a row → one size smaller; a correct step → one size bigger. "Stuck detected" = the engine's own check of the student's words (idk, "just tell me", asks for the answer). "AI verdict" = Socrates' judgement of that line, reported in its META.
