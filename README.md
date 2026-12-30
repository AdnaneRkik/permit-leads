# Building Permit Leads

An n8n workflow that reads Chicago's new building permits every weekday morning and mails a flooring company the few that are worth a call, each with a reason.

**Try it:** https://adnaneautomations.com/demos/permit-leads/

The permits are real and public. The company, Brackwell Floors, is made up.

![One run in n8n](public/workflow.png)

## What it does

1. Asks the city for the permits of the last 10 days, up to three times.
2. Checks the answer. Empty, cut off, columns gone, or nothing new for more than 5 days: the office gets a mail with the reason, not an empty list.
3. Reads each permit and gives points: inside work in an office, shop, clinic or school counts, private homes and roofs do not.
4. Compares with the leads it already sent. A second permit for the same floor is shown with the first one named, because a demolition is often followed by the real job.
5. Sends the mail, and only then writes the list. If the mail fails, the same jobs come again the next morning.

## How good is it

The rules were made with the permits of November 2026. Then 120 permits of December were drawn by lot, out of alterations, new buildings and small inside work. An AI reader that did not know the rules labelled them one by one, and the rules ran once.

| Reader says | Call today | Have a look | Left out |
|---|---|---|---|
| Worth a call (32) | 15 | 12 | 5 |
| Not worth a call (86) | 0 | 3 | 83 |
| Cannot tell (2) | 0 | 0 | 2 |

The five misses were not repaired afterwards. After the test two things changed that do not touch this result: a job under the minimum amount can no longer be under "Call today", and text between stars is read instead of dropped.

Tried in a real n8n 2.50: the schedule, a second run on the same day, the mail server down, the city down, old data, no data, a missing column and a crash in the middle.

## Use it

1. Import `n8n/permit-leads.json`. It needs n8n with data tables.
2. Choose your mail account in the two mail steps.
3. Change the wishes in "What we want": addresses, minimum amount, [community areas](https://en.wikipedia.org/wiki/Community_areas_in_Chicago) by number. The words the rules look for are in `lib/permits.mjs`; run `npm run workflow` after a change.

`npm test` runs 19 tests without n8n. `node scripts/mailbox.mjs <folder>` is a small mailbox for trying it without sending anything.

## Limits

- A permit says what is planned, not whether the floor is already ordered.
- The rules read words. A text that names only "alterations" and the piping can hide a good job.
- Another city has other columns and other words, so the rules have to be made again with its permits.
- The amount on a permit is what the applicant wrote.

## Data

[Building Permits, City of Chicago](https://data.cityofchicago.org/d/ydr8-5enu). `public/permits.json` is a changed copy from December 30, 2026: names of people and builders are left out, and so are texts and addresses of private homes.

This site provides applications using data that has been modified for use from its original source, www.cityofchicago.org, the official website of the City of Chicago. The City of Chicago makes no claims as to the content, accuracy, timeliness, or completeness of any of the data provided at this site. The data provided at this site is subject to change at any time. It is understood that the data provided at this site is being used at one's own risk.

The code is under the MIT license.
