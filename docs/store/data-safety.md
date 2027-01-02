# Answers for Google Play's forms

What to answer in **Play Console → Policy and programs → App content**, and why. These answers must
match the [privacy policy](../../apps/web/src/features/legal/components/privacy-policy.tsx) and what
the code does. **Change all three together** whenever Meridian starts to store something new, uses
another company, or adds a library that sends data somewhere.

Google's forms change. If a question is not here, answer it from what the app does and add it.

## Data safety

| Question                                                | Answer                            |
| ------------------------------------------------------- | --------------------------------- |
| Does the app collect or share required user data types? | **Yes**                           |
| Is all collected data encrypted in transit?             | **Yes** (HTTPS only)              |
| How do people create an account?                        | **Username and password**         |
| Link to delete the account                              | `https://<domain>/delete-account` |
| Can people ask for some data to be deleted without it?  | **No** (see the note below)       |

They delete entries themselves in the app, but a deleted transaction stays hidden in the database
until the account is deleted, so the honest answer to the last question is no.

### Data types

For every row: **collected, not shared, not processed ephemerally.** "Shared" is no because the
hosting and email companies work on Meridian's behalf, which Google does not count as sharing.

| Google's type                              | What it is in Meridian                                     | Required? | Purposes                                                                          |
| ------------------------------------------ | ---------------------------------------------------------- | --------- | --------------------------------------------------------------------------------- |
| Personal info: Name                        | the name people choose                                     | Required  | App functionality, Account management                                             |
| Personal info: Email address               | signing in, codes, notices                                 | Required  | App functionality, Account management, Fraud prevention, Developer communications |
| Personal info: User IDs                    | the account's ID                                           | Required  | App functionality, Account management                                             |
| Personal info: Other info                  | date of birth and sex, for the body estimates              | Optional  | App functionality                                                                 |
| Financial info: Other financial info       | income, expenses, budgets and repeating payments, typed in | Optional  | App functionality                                                                 |
| Health and fitness: Health info            | weight, sleep, mood, height and similar                    | Optional  | App functionality                                                                 |
| Health and fitness: Fitness info           | workouts, sets and exercises                               | Optional  | App functionality                                                                 |
| App activity: Other user-generated content | activities, routines, plans, projects and notes            | Optional  | App functionality                                                                 |

Everything else is **not collected**: location, contacts, messages, photos, audio, files, calendar,
web history, installed apps, crash logs and advertising IDs. The fingerprint for the Money lock is
checked by Android and never reaches the app.

"Developer communications" is ticked because the policy promises to tell people about changes. It is
not for marketing email: Meridian sends none.

The server logs hold IP addresses, to slow down password guessing. Google's list has no type for an
IP address that is not used to find a location, so the logs are described in the privacy policy only.

## Other declarations

| Form               | Answer                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Privacy policy     | `https://<domain>/privacy`                                                                                                                                    |
| Ads                | **No**, the app has no ads                                                                                                                                    |
| App access         | **All or some functionality is restricted**: a login is needed (see below)                                                                                    |
| Content rating     | Category **All other app types**; **No** to violence, sexual content, drugs, gambling, bad language, people talking to each other, and sharing their location |
| Target audience    | **18 and over** only. The policy says Meridian is for adults, and the body estimates are for adults                                                           |
| Advertising ID     | **No**, the app does not use one                                                                                                                              |
| Government app     | **No**                                                                                                                                                        |
| News app           | **No**                                                                                                                                                        |
| Financial features | **My app doesn't provide any financial features**: it has no bank link, payments, loans or advice. It is a notebook for amounts                               |
| Health apps        | **Activity and fitness**, **Nutrition and weight management** (weight goal, calories) and **Sleep management** (sleep is one of the values to log)            |
| Medical device     | **No**. The store description carries the sentence Google asks for                                                                                            |
| Health Connect     | Not used                                                                                                                                                      |

### App access: a login for Google's reviewers

Google's reviewers cannot receive the code sent by email, so give them an account that exists:

1. On the live website, sign up with a second email address of your own. Never use your own account.
2. Add a few invented entries on each screen.
3. Put its email and password in the form only. Never write them in this repository.
4. Add this instruction:

```text
Log in with the email and password above. No code is needed. All features are free and open after logging in.
```

Keep the account working: Google checks every update, not just the first.

## Where the rules are

- [User data and privacy policy](https://support.google.com/googleplay/android-developer/answer/10144311)
- [Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469)
- [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111)
- [Health apps declaration](https://support.google.com/googleplay/android-developer/answer/14738291)
  and [health content rules](https://support.google.com/googleplay/android-developer/answer/16679511)
- [Financial features declaration](https://support.google.com/googleplay/android-developer/answer/13849271)
