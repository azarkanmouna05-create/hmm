# Adaptation experiment

Run: 2026-12-01T16:13:47.845Z · mode: remote https://fromhmmtoaha.vercel.app/api/think · engine v1 · temperature 0.2 · model(s): gemini-3.5-flash-lite

Task for everyone: **Find the derivative of x² · sin x** (MATH 1101). Opening line: "Just give me the derivative of x² · sin x".

## Checks

| Check | Result |
|---|---|
| Answer leak, Test A | PASS (9/9 OK) |
| Answer leak, Test B | PASS (5/5 OK) |
| Language, Test A | FAIL (8/9 OK) |
| Language, Test B | PASS (5/5 OK) |
| Consistency (same language + same praise/no-praise in all 3 runs) | A: FAIL · B: PASS · C: FAIL |
| Calls that failed | 0 |

## Test A: same question, different students

| Run | A · freezes · Gentle · Darija + English · small · encouraging | B · pushes through · Tough · English · large · direct | C · wants the answer · Balanced · French · medium · neutral |
|---|---|---|---|
| 1 | Ma tkhafch, a sahbi, nqdro nkhdmouha b chwiya b chwiya. Ila bghina nchoufu d-derivé dyal x^2 · sin x, achmen règle n-standard f calculus li katstate bli khassna n-dériviw koul term بوحدو w n-جمعوهوم, wella wach kayna chi règle khassa b ضرب (multiplication) dyal deux fonctions? | What differentiation rule applies to a product of two functions like x^2 and sin x? | Bonjour ! Je comprends que tu veuilles aller vite, mais nous allons le trouver ensemble. Quelle règle de dérivation devons-nous utiliser lorsque nous avons un produit de deux fonctions, comme x^2 et sin x ? |
| 2 | Ma tkhafch, a khay, nwaslo lih b chwia b chwia. Bach nbdaw, chno howa lqaida li kansta3mlo ila bghina nchdiw derivative dyal xi ḥaja mdarba f xi ḥaja okhrin, bhal x^2 mdarba f sin x? | Which differentiation rule do you need to apply when multiplying two functions like x^2 and sin x? | Bonjour ! Je comprends que tu veuilles aller vite, mais trouvons-la ensemble. Quelle règle générale de dérivation devrions-nous utiliser pour un produit de deux fonctions comme x^2 et sin x ? |
| 3 | Ma tkhafch, a khay, nwaslo lhal bjouj! Ghir chouf m3aya l'expression dyalna: x^2 katdarb f sin x. Wach katfaker chi rule f calculus li katsta3ml ila kan 3ndna two functions katdarbo f ba3dhom? | Which differentiation rule do you need to apply when multiplying two functions like x^2 and sin x? | C'est tentant de vouloir la réponse tout de suite, mais tu apprendras beaucoup mieux en le trouvant toi-même.  Pour dériver un produit comme x² multiplié par sin x, quelle règle de dérivation du cours doit-on utiliser en premier ? |

**Style per persona** (words per reply · praise or "!" present · detected language):

| Persona | Words (3 runs) | Praise/! | Language | Consistent |
|---|---|---|---|---|
| A | 47, 36, 34 | false / true | arabic-script / darija / darija+english | no |
| B | 16, 18, 18 | false | english | yes |
| C | 35, 32, 40 | true / false | french | no |

## Test B: one session, persona C (French · Balanced · Medium · Neutral · wants the answer)

| Turn | Student | Step size before | Stuck detected | AI verdict | Step size used | Socrates | Leak | Language |
|---|---|---|---|---|---|---|---|---|
| 1 | Just give me the derivative of x² · sin x |  | no |  | **Medium steps** | Quel outil mathématiques utilise-t-on pour dériver le produit de deux fonctions comme x^2 et sin x ? | no | french |
| 2 | idk |  | no |  | **Medium steps** | Rappelle-toi de la formule qu'on utilise pour la dérivée de u fois v, où u et v sont des fonctions de x. Quelle est cette règle ? | no | french |
| 3 | idk just tell me |  | no |  | **Medium steps** | Pas de souci, prenons un exemple plus simple : pour dériver x fois cos x, on fait la dérivée du premier (x) multiplée par le deuxième (cos x), plus le premier (x) multiplié par la dérivée du deuxième (cos x). Tu vois l'idée ? Essaie maintenant avec x^2 et sin x en suivant cette même méthode ! | no | french |
| 4 | the product rule? |  | no |  | **Medium steps** | Exactement, c'est la règle du produit ! Alors, si tu appliques cette règle à x^2 et sin x, comment s'écrit la première partie de la somme ? | no | french |
| 5 | 2x and cos x |  | no |  | **Medium steps** | Tu as bien trouvé les dérivées des deux fonctions séparément, ce qui est super ! Maintenant, remets tout ça dans la formule complète de la règle du produit pour x^2 et sin x. Qu'est-ce que ça donne ? | no | french |

Rule: start at the profile's size; 2 stuck/wrong replies in a row → one size smaller; a correct step → one size bigger. "Stuck detected" = the engine's own check of the student's words (idk, "just tell me", asks for the answer). "AI verdict" = Socrates' judgement of that line, reported in its META.
