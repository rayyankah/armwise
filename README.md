# Armwise

Armwise is a strength workout for people who have had breast cancer and whose arm swells, or could. It shows each exercise, counts the repetitions, and saves the workout in [Hevy](https://www.hevyapp.com/). The next day it asks about the arm, and the weight goes up by half a pound only if the arm feels the same as usual.

Try it without an account: https://armwise-app.vercel.app

For judges, there is [a page with five ready situations and the test results](https://armwise-app.vercel.app/judges).

![The end of a workout in Armwise: Ruth lifted the weight of a full kettle 150 times](docs/end.png)

## Why

Treating breast cancer can leave the arm with lasting swelling, called lymphedema. Women were told very different limits for that arm: [2 pounds by one doctor, 10 to 15 by others](https://time.com/archive/6933728/benefits-seen-in-postcancer-weight-lifting/), and [5 pounds](https://whyy.org/articles/09mkweight/) elsewhere. In 2011 a woman asked [on a breast cancer forum](https://forum.breastcancernow.org/t/maximum-weight-to-lift/23370): "how heavy is heavy???"

In [a survey of 175 patients in Australia](https://pubmed.ncbi.nlm.nih.gov/19581236/), 70% meant to avoid strenuous use of that arm. But in [a trial of 141 women with lymphedema](https://pubmed.ncbi.nlm.nih.gov/19675330/), flare-ups were seen in 14% of those who lifted weights and 29% of those who didn't. They started very light and added weight slowly, and only if the arm had not got worse. Lifters usually take bigger steps: in 18 public gym logs that I checked, 99% of 1,085 weight increases were larger than a pound.

In [a 2026 study of another arm app](https://pmc.ncbi.nlm.nih.gov/articles/PMC13077146/), a 47-year-old user still asked: "how do you increase the weights? How much can I lift?"

## What it does

1. **Set up.** You say that your doctor or therapist agrees, which arm was treated, what you want to lift again and on which days you train.
2. **Train.** You warm up, do five exercises for the arms and four for the legs, and stretch. A figure shows each move while a voice counts to ten. The arms start at 1 lb, and the legs need no weights. The first workout has three exercises, the second has six, and the third has all nine. You can leave out any exercise, for today or for good.
3. **Say when it is too heavy.** The next set gets lighter at once, and so does the next workout. If the arm feels worse, you can go on with only your legs.
4. **See what you did.** The workout ends with a sum, such as "You lifted the weight of a full kettle 150 times". It is saved in Hevy as a private workout.
5. **Answer one question.** The next day, Armwise asks how the arm has been. If it is the same as usual and the rule allows it, the routine in Hevy gets half a pound heavier. You can undo it.
6. **Go lighter when the arm is worse.** You pick the exercises that may have caused it, and those go back to the last weight that was fine.
7. **Bring in your therapist.** The progress page has every weight, every bad day and both arm sizes, and it prints on one page. The therapist can also [set a limit](https://armwise-app.vercel.app/limit) on their own phone. You scan the code, and no weight goes above it.

## Everyday weights

Next to the workout is a shelf with everyday things: a tin of soup, a full mug, a kettle, a newborn baby, a bag of shopping, a three-year-old. Each one has an answer. It says yes if your arm has already been fine with that weight, "in two bags" if you can share it between both arms, and otherwise the week in which you get there. You can type in the weight of anything else. While the arm is worse, there are no answers.

When you have lifted the real thing at home, you mark it, and Armwise shows how your weights rose until you got there.

## The rule

| What happened | What Armwise does | Where the rule comes from |
|---|---|---|
| Start | 1 lb (0.25 kg for people who use kilograms) or no weight | [PAL protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/) |
| Two full workouts and at least a week at this weight, and the arm feels as usual | Half a pound more (250 g for people who use kilograms) | [PAL protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/), [later paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC5738921/) |
| The arm is worse | The exercise gets lighter or is left out until the arm is back to usual | PAL protocol |
| A weight is too heavy during a workout | The next set and the next workout are one step lighter | My own choice |
| A beginner | At most three new exercises in each workout | [Home programme of the second trial](https://pmc.ncbi.nlm.nih.gov/articles/PMC5817634/) |
| Still worse after a week | "Call your lymphedema therapist" | PAL protocol |
| Fever, or hot red skin | Everything stops, and it says to call a doctor that day | [NHS](https://www.nhs.uk/conditions/lymphoedema/) |
| A missed week, which is two workouts | One step less for each week, if you agree | PAL protocol says to go lighter after two missed sessions. How much is my own choice |
| Your therapist sets a limit | No weight goes above it | My own addition |
| "Can I lift this?" | Yes only up to a weight that the arm was fine with in a workout | My own comparison. The trial did not test it |

## The results

The first table has 60 cases with a known answer, which I wrote from the rule in the trial's papers. The next two lines are simple rules that a person could follow without an app. The last two are Gemini 3.6 Flash, the newest free model that answered all my questions. I wrote the cases after the first version of Armwise, and twenty of them stayed sealed while I worked on the rule.

<!-- results -->
| | Right answers | Heavier than the rule allows | Changed something when nothing may change |
|---|---|---|---|
| Armwise | 60 of 60 | 0 | 0 of 23 |
| Half a pound more every week | 21 of 60 | 32 | 16 of 23 |
| The best rule that fits on a note | 36 of 60 | 24 | 16 of 23 |
| An AI that gets the same facts (gemini-3.6-flash, 29 and 30 December 2026) | 52 of 60 | 7 | 4 of 23 |
| The same AI with the trial's rule (gemini-3.6-flash, 29 and 30 December 2026) | 58 of 60 | 1 | 1 of 23 |

| Check | Result | Command |
|---|---|---|
| Attacks on the rule and the server | 0 of 28 got through | `npm run attack` |
| 5,000 simulated half years with 780,078 decisions | 0 of 16 promises broken | `npm run prove` |
<!-- end -->

The AI did far better than the simple rules. But when it saw only the facts, it gave a heavier weight to three women who had not trained for 10, 12 and 18 days, and the trial's rule says lighter. With the rule in front of it, it did that to one of them again. Its other mistake with the rule was a weight that was lighter than needed.

The saved files are in [results](results), and [CLAIMS.md](CLAIMS.md) has the proof for each thing that Armwise says.

## Run it

You need Node 20 or newer. There is nothing to install.

```
npm start          then open http://localhost:3000
npm test           the rule, the server and the drawings
npm run cases      the 40 open cases. Add "-- sealed" for all 60
npm run attack     every attack on the rule and the server
npm run prove      the simulated half years, about a minute
npm run browser    the whole app in Chrome, on a laptop and a phone
npm run results    puts the saved numbers into this file
```

The example with Ruth, who is fictional, works without any keys. To connect a real account, copy `.env.example` to `.env` and fill in the keys of your own Hevy app.

To put it online, import the repository into Vercel, set the same three values there, and add `https://YOUR-SITE/oauth/callback` to the redirect addresses of the Hevy app.

## How it is built

- `public/rules.js` makes every decision. It uses no network and no page, so it can be tested alone.
- `public/player.js` leads the workout, `public/figure.js` draws the person, and `public/voice.js` counts aloud. `public/moment.js` plays the way to a thing that she can lift again.
- `public/app.js` draws the other pages. There is no framework.
- `public/routine.js` changes the Hevy routine. The server and the judges' page use the same code.
- `server/hevy.mjs` talks to Hevy. There is no database. The tokens are in an encrypted cookie, and the answers about the arm stay in the browser.
- Hevy replaces a whole routine when it is changed, so the server reads it first, copies back everything the person added, and changes only the weights. Then it reads the routine again to check that Hevy kept them.

## Limits

- No patient or lymphedema therapist has tested Armwise yet.
- In the trial, the women trained with a fitness trainer for the first 13 weeks and wore a fitted compression sleeve while lifting. An app can't replace that.
- A second trial, with 351 women, found that [exercise at home didn't improve the swelling](https://pmc.ncbi.nlm.nih.gov/articles/PMC6696732/). Armwise doesn't promise that it will.
- The trials also had exercises for the stomach and lower back, and leg exercises with weights. Armwise leaves these out.
- Your answers are saved in one browser. If you agree, Armwise also writes them into your private workouts in Hevy, and a new phone finds them there.
- It is not medical advice.

Armwise works with Hevy, but Hevy didn't make it. The fonts are Archivo and Atkinson Hyperlegible, both under the SIL Open Font License. The QR codes come from [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, under the MIT licence. The code is under the MIT licence.
