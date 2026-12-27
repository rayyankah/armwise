# Armwise

Armwise sets the next weight in [Hevy](https://www.hevyapp.com/) for people who lift after breast cancer and who have lymphedema, or could get it. A weight goes up only after two good sessions, and only if the arm stayed calm.

![Armwise after a calm week: the workout is half a pound heavier, and the kettle can be marked as lifted](docs/today.png)

## Why

Treating breast cancer can leave the arm with lasting swelling, called lymphedema. In [a survey of 175 patients in Australia](https://pubmed.ncbi.nlm.nih.gov/19581236/), 70% meant to avoid strenuous use of that arm. But in [a trial of 141 women with lymphedema](https://pubmed.ncbi.nlm.nih.gov/19675330/), flare-ups were seen in 14% of those who lifted weights and 29% of those who didn't. They followed a slow plan and only added weight while the arm stayed calm. Lifters usually take bigger steps: in 18 public gym logs that I checked, 99% of 1,085 weight increases were larger than a pound.

In [a 2026 study of another arm app](https://pmc.ncbi.nlm.nih.gov/articles/PMC13077146/), a 47-year-old user asked: "how do you increase the weights? How much can I lift?"

## What it does

1. You say that your doctor or therapist agrees, which arm was treated, and which everyday things you stopped lifting.
2. Armwise makes one routine in Hevy with five arm exercises, starting at 1 lb.
3. After a workout it asks how your arm has been. If you press "Calm" and the rule allows it, the weights in your Hevy routine go up by half a pound. You can undo it.
4. If your arm is worse, you pick the exercises that may have caused it, and those go back to the last calm weight.
5. If you missed a week or more, it suggests a lighter start.
6. The arm record shows every change and both arm sizes on one page that you can print for your therapist.

As your calm weights rise, the names of the things you stopped lifting fill with colour. When you have lifted one of them yourself, you press a button to mark it.

## The rule

| What happened | What Armwise does | Where the rule comes from |
|---|---|---|
| Start | 1 lb or no weight | [PAL protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/) |
| Two sessions with every set of ten, a week at this weight, a calm arm | Half a pound more (250 g for people who use kilograms) | [PAL protocol](https://pmc.ncbi.nlm.nih.gov/articles/PMC2730488/), [later paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC5738921/) |
| The arm is worse | The exercise gets lighter or is skipped until the arm is calm | PAL protocol |
| Still worse after a week | "Call your lymphedema therapist" | PAL protocol |
| Fever, or hot red skin | Everything stops, and it says to call a doctor that day | [NHS](https://www.nhs.uk/conditions/lymphoedema/) |
| A missed week | One step less for each week, if you agree | My own choice, because the papers don't say |

`npm run prove` puts 5,000 made-up half years through the rule. In the saved run it made 802,460 decisions and broke none of its eight promises ([results/rules.json](results/rules.json)).

## Run it

You need Node 20 or newer. There is nothing to install.

```
npm start          then open http://localhost:3000
npm test           26 tests for the rule and the server
npm run prove      the 5,000 half years, about a minute
```

Ruth, the made-up example, works without any keys. To connect a real account, copy `.env.example` to `.env` and fill in the keys of your own Hevy app.

To put it online, import the repository into Vercel, set the same three values there, and add `https://YOUR-SITE/oauth/callback` to the redirect addresses of the Hevy app.

## How it is built

- `public/rules.js` makes every decision. It uses no network and no page, so it can be tested alone.
- `public/app.js` draws the pages. There is no framework.
- `server/hevy.mjs` talks to Hevy. There is no database. The tokens are in an encrypted cookie, and the answers about the arm stay in the browser.
- Hevy replaces a whole routine when it is changed, so the server reads it first, copies back everything the person added, and changes only the weights. Then it reads the routine again to check that Hevy kept them.

## Limits

- No patient or lymphedema therapist has tested Armwise yet.
- In the trial, the women trained with a fitness trainer for the first 13 weeks and wore a fitted compression sleeve while lifting. An app can't replace that.
- A second trial, with 351 women, found that [exercise at home didn't improve the swelling](https://pmc.ncbi.nlm.nih.gov/articles/PMC6696732/). Armwise doesn't promise that it will.
- Your answers are saved in one browser. You can save a copy and open it on another device.
- It is not medical advice.

Armwise works with Hevy, but Hevy didn't make it. The fonts are Archivo and Atkinson Hyperlegible, both under the SIL Open Font License. The code is under the MIT licence.
