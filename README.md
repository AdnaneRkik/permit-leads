# Building Permit Leads

[![Tests](https://github.com/AdnaneRkik/permit-leads/actions/workflows/tests.yml/badge.svg)](https://github.com/AdnaneRkik/permit-leads/actions/workflows/tests.yml)

An n8n workflow that reads Chicago's new building permits every weekday morning and emails a flooring company the few that are worth a call, each with a reason.

**Try it:** https://adnaneautomations.com/demos/permit-leads/

The permits are real and public. The company, Brackwell Floors, is an example.

![One run in n8n](public/workflow.png)

## What it does

1. Reads the wishes and the list of leads it already sent. An area number that does not exist stops the run with a reason.
2. Asks the city for the permits of the last 10 days, up to three times. After a longer break it goes back to the last list.
3. Checks the answer. Empty, cut off, columns gone or renamed, or nothing new for more than 5 days: the office gets an email with the reason, not an empty list.
4. Reads each permit and gives points: inside work in an office, shop, clinic or school counts, private homes and roofs do not.
5. Compares with the leads it already sent. A second permit for the same floor is shown with the first one named, because a demolition is often followed by the real job.
6. Sends the email, and only then writes the list. If the email fails, the same jobs come again the next morning. If the list cannot be written, the office is told that some jobs will come twice.

## How good is it

The rules were made with the permits of November 2026. In a first test on 120 permits of December they found 27 of 32 good ones. A review of that version showed wrong calls, for example facade work and pure demolition, so the rules were corrected and frozen. Then 120 other December permits were picked at random, out of alterations, new buildings and small inside work. An AI reader that did not know the rules labelled them one by one, and the rules ran once.

| Reader says | Call today | Have a look | Left out |
|---|---|---|---|
| Worth a call (22) | 14 | 6 | 2 |
| Not worth a call (94) | 0 | 5 | 89 |
| Cannot tell (4) | 1 | 3 | 0 |

So 20 of 22 good permits were found, 14 of them under "Call today". The labels are in [eval/blind-test.json](eval/blind-test.json), and `node scripts/blind-test.mjs` asks the city for the same permits and counts again.

After this test one rule was added: ceiling tiles and vinyl windows are not floors. It changes nothing in these 120. The reader is an AI, not a flooring person, so a real company should repeat the test with its own yes and no.

Tried in a real n8n 2.50: the schedule, a second run on the same day, a break of four weeks, six mornings one after the other, the mail server down, the city down, old data, no data, a missing and a renamed column, a wrong area, a lead list that cannot be written, and a crash in the middle.

## Use it

1. Import `n8n/permit-leads.json`. It needs n8n with data tables.
2. Choose your mail account in the two email steps.
3. Change the wishes in "What we want": addresses, minimum amount, words that count more, [community areas](https://en.wikipedia.org/wiki/Community_areas_in_Chicago) by number. The words the rules look for are in `lib/permits.mjs`; run `npm run workflow` after a change.

`npm test` runs 23 tests without n8n. `node scripts/mailbox.mjs <folder>` is a small mailbox for trying it without sending anything.

## Limits

- A permit says what is planned, not whether the floor is already ordered.
- The rules read words. A text that names only "alterations" and the piping can hide a good job, and "carpet by others" or "no flooring work" still counts as flooring.
- Another city has other columns and other words, so the rules have to be made again with its permits.
- The emails go through one mail server. When it is down, nobody gets a warning that day; the run shows as failed in n8n and the jobs come with the next good run.
- The first email covers 10 days and is long. After that it is a few jobs a day.
- The city names the builder on many permits, but gives no phone number.
- The amount on a permit is what the applicant wrote.

## Data

[Building Permits, City of Chicago](https://data.cityofchicago.org/d/ydr8-5enu). `public/permits.json` is a changed copy from December 30, 2026: names of people and builders are left out, and so are texts and addresses of private homes.

This site provides applications using data that has been modified for use from its original source, www.cityofchicago.org, the official website of the City of Chicago. The City of Chicago makes no claims as to the content, accuracy, timeliness, or completeness of any of the data provided at this site. The data provided at this site is subject to change at any time. It is understood that the data provided at this site is being used at one's own risk.

The code is under the MIT license.
