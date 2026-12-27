# Armwise

Armwise is a strength workout for people who have had breast cancer and whose arm swells, or could. It shows each exercise, counts the repetitions, and saves the workout in [Hevy](https://www.hevyapp.com/). The next day it asks about the arm, and the weight goes up by half a pound only if the arm feels the same as usual.

Try it without an account: https://armwise-app.vercel.app

![The end of a workout in Armwise: Ruth lifted the weight of a full kettle 150 times](docs/end.png)

## Why

Treating breast cancer can leave the arm with lasting swelling, called lymphedema. In [a survey of 175 patients in Australia](https://pubmed.ncbi.nlm.nih.gov/19581236/), 70% meant to avoid strenuous use of that arm. But in [a trial of 141 women with lymphedema](https://pubmed.ncbi.nlm.nih.gov/19675330/), flare-ups were seen in 14% of those who lifted weights and 29% of those who didn't. They followed a slow plan and only added weight while the arm stayed calm. Lifters usually take bigger steps: in 18 public gym logs that I checked, 99% of 1,085 weight increases were larger than a pound.

In [a 2026 study of another arm app](https://pmc.ncbi.nlm.nih.gov/articles/PMC13077146/), a 47-year-old user asked: "how do you increase the weights? How much can I lift?"

## What it does

1. **Set up.** You say that your doctor or therapist agrees, which arm was treated, what you want to lift again and on which days you train.
2. **Train.** A figure shows the move at the right speed while a voice counts to ten. Then you get a minute of rest. There are five exercises, starting at 1 lb.
3. **See what you did.** The workout ends with a sum, such as "You lifted the weight of a full kettle 150 times". It is saved in Hevy as a private workout.
4. **Answer one question.** The next day, Armwise asks how the arm has been. If it is the same as usual and the rule allows it, the routine in Hevy gets half a pound heavier. You can undo it.
5. **Go lighter when the arm is worse.** You pick the exercises that may have caused it, and those go back to the last weight that was fine. You can also stop in the middle of a workout.
6. **Show your therapist.** The progress page has every weight, every bad day and both arm sizes, and it prints on one page.

A row of everyday things fills up as the weights rise: a tin of soup, a full mug, a kettle, a bag of shopping, a grandchild. When you have lifted the real one at home, you mark it, and Armwise plays your weeks from the first weight to this one.

## The rule

| What happened | What Armwise does | Where the rule comes from |
|---|---|---|
| Start | 1 lb (0.25 kg for people who use kilograms) or no weight | [PAL protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/) |
| Two sessions with every set of ten, a week at this weight, an arm that feels as usual | Half a pound more (250 g for people who use kilograms) | [PAL protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/), [later paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC5738921/) |
| The arm is worse | The exercise gets lighter or is left out until the arm is back to usual | PAL protocol |
| Still worse after a week | "Call your lymphedema therapist" | PAL protocol |
| Fever, or hot red skin | Everything stops, and it says to call a doctor that day | [NHS](https://www.nhs.uk/conditions/lymphoedema/) |
| A missed week | One step less for each week, if you agree | My own choice, because the papers don't say |

`npm run prove` puts 5,000 made-up half years through the rule. In the saved run it made 802,460 decisions and broke none of its eight promises ([results/rules.json](results/rules.json)).

## Run it

You need Node 20 or newer. There is nothing to install.

```
npm start          then open http://localhost:3000
npm test           36 tests for the rule and the server
npm run prove      the 5,000 half years, about a minute
```

Ruth, the made-up example, works without any keys. To connect a real account, copy `.env.example` to `.env` and fill in the keys of your own Hevy app.

To put it online, import the repository into Vercel, set the same three values there, and add `https://YOUR-SITE/oauth/callback` to the redirect addresses of the Hevy app.

## How it is built

- `public/rules.js` makes every decision. It uses no network and no page, so it can be tested alone.
- `public/player.js` leads the workout, `public/figure.js` draws the person, and `public/voice.js` counts aloud. `public/moment.js` plays the way to a thing that she can lift again.
- `public/app.js` draws the other pages. There is no framework.
- `server/hevy.mjs` talks to Hevy. There is no database. The tokens are in an encrypted cookie, and the answers about the arm stay in the browser.
- Hevy replaces a whole routine when it is changed, so the server reads it first, copies back everything the person added, and changes only the weights. Then it reads the routine again to check that Hevy kept them.

## Limits

- No patient or lymphedema therapist has tested Armwise yet.
- In the trial, the women trained with a fitness trainer for the first 13 weeks and wore a fitted compression sleeve while lifting. An app can't replace that.
- A second trial, with 351 women, found that [exercise at home didn't improve the swelling](https://pmc.ncbi.nlm.nih.gov/articles/PMC6696732/). Armwise doesn't promise that it will.
- Saving a workout in Hevy needs the `modify-workout` permission. The Hevy app behind the public site doesn't have it yet, so there a finished workout stays in the browser and still counts for the plan.
- Your answers are saved in one browser. You can save a copy and open it on another device.
- It is not medical advice.

Armwise works with Hevy, but Hevy didn't make it. The fonts are Archivo and Atkinson Hyperlegible, both under the SIL Open Font License. The code is under the MIT licence.
