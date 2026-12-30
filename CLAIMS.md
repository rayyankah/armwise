# Claims and their proof

## About the illness and the trials

| Claim | Proof |
|---|---|
| Cancer treatment can leave the arm swollen for good | [NHS](https://www.nhs.uk/conditions/lymphoedema/) |
| Women were told very different limits: 2, 5, or 10 to 15 pounds | [Time, 2009](https://time.com/archive/6933728/benefits-seen-in-postcancer-weight-lifting/), [WHYY, 2010](https://whyy.org/articles/09mkweight/) |
| 70% of 175 patients meant to avoid strenuous use of the arm | [Survey in Australia](https://pubmed.ncbi.nlm.nih.gov/19581236/) |
| Of 141 women with a swollen arm, 14% of those who lifted had a flare-up, and 29% of those who didn't | [Trial, 2009](https://pubmed.ncbi.nlm.nih.gov/19675330/) |
| Exercise at home did not improve the swelling | [Trial with 351 women](https://pmc.ncbi.nlm.nih.gov/articles/PMC6696732/) |

Armwise does not say that it prevents or heals anything.

## About the rule

| Claim | Source | Test |
|---|---|---|
| It starts at 1 lb or with no weight | [Trial protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/) | `test/rules.test.mjs` |
| It goes up by half a pound after two full workouts and a week, if the arm is the same as usual | [Trial protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/), [later paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC5738921/) | `cases/open.json`, `test/prove.mjs` |
| Only the exercises that may have made the arm worse get lighter | [Trial protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/) | `cases/open.json`, `test/prove.mjs` |
| It suggests lighter weights after a missed week | [Trial protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/), which goes lighter after two missed sessions. The size of the step is my choice | `test/rules.test.mjs` |
| No weight goes above the therapist's limit | My own addition | `test/prove.mjs`, `test/attack.mjs`, and in a real Hevy account on 29 December 2026 |
| It says yes to a thing at home only if the arm was fine with that weight | My own comparison, not tested in a trial | `test/prove.mjs` |
| At most three new exercises come into a workout | [Home programme of the second trial](https://pmc.ncbi.nlm.nih.gov/articles/PMC5817634/) | `test/prove.mjs` |

## About the results

| Claim | File |
|---|---|
| The 60 cases, and what each rule answered | `cases/open.json`, `cases/sealed.json`, `results/cases.json` |
| What the AI answered in each case | `results/ai-answers.json`, and `test/cases-ai.mjs` has the questions |
| The sealed cases were not changed | `test/cases.mjs` checks their hash before it runs them |
| The attacks | `results/attacks.json` |
| The simulated half years | `results/rules.json` |

The simulated women are random numbers. They show that the program keeps to the rule. They do not show that the rule helps a real arm.

## About Hevy

| Claim | Test |
|---|---|
| A routine that the person changed keeps everything they added | `test/server.test.mjs` |
| No other website can change the routine, and nobody can without signing in | `test/attack.mjs` |
| Workouts are saved as private | `test/server.test.mjs` |

## Not proven

- No patient or lymphedema therapist has tried Armwise.
- Half a pound is the smaller of the two steps in the protocol, and Armwise always takes it. I found no study that compares the two.
