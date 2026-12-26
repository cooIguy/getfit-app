# GetFit meals

Local meal planner for one phone. No login and no backend.

## Run

```bash
python -m pip install cryptography
python scripts/serve.py
```

On this computer, open `http://localhost:4173`.

## Install on a Samsung phone

The easy way is the GitHub Pages address, which already uses trusted HTTPS:

1. On the phone, open Chrome and go to `https://cooiguy.github.io/getfit-app/`.
2. Open the Chrome menu and tap **Install app** or **Add to Home screen**.

The local server below also works when the phone and this computer share Wi-Fi. Use it when you are changing the app on this computer.

Use Chrome on the phone. The phone and this computer must use the same Wi-Fi. Android installs the app only from a trusted HTTPS address.

1. Start the server with `python scripts/serve.py` and leave that window open.
2. On the phone, open the `Phone certificate` address printed by the server and download `getfit-ca.crt`.
3. On the Samsung, open Settings and search for **CA certificate**. Choose **Install certificate**, then **CA certificate**, and pick `getfit-ca.crt`. Confirm the warning.
4. In Chrome, open the `Phone install` address printed by the server, for example `https://10.252.244.178:8443`. The page should open without a certificate warning.
5. Open the Chrome menu and tap **Install app** or **Add to Home screen**. The install bar in the app does the same thing when Chrome offers it.

After that, GetFit opens from the home screen like an app. Meal data stays in the phone browser storage. The computer server still has to be running the first time the phone loads the app. After that first load, the installed app can reopen from its saved copy. Start the server again when the app files change.

Data stays in the browser `localStorage`.

Starter food prices and nutrition values are placeholders. Check them before shopping.

Each meal shows a time. Open **Meal times** from Today or Targets to change breakfast, shake, lunch, snack, and dinner. Turn on **Remind me at meal times** and allow notifications if you want a browser alert. Reminders need the page to stay open. A local page cannot wake the phone after the browser is fully closed.

Use Plan, Foods, Shop, and Weight in the bottom bar. Open **What do you not eat?** from Foods or Targets to mark foods and recipes you or your girlfriend skip. New plans leave those out. A saved plan that still includes one asks you to generate it again.

The exclusion screen follows the Litebite “What do you not eat?” ingredient-warnings screen from the Meal Plan Tracker by Khushi Shroff, CC BY 4.0: https://www.figma.com/community/file/1573025095988578251/litebite-meal-plan-tracker

The phone UI uses Ionic Framework 9.1.2 and Ionicons, both MIT licensed: https://ionicframework.com/docs. The Ionic files are vendored in `vendor/ionic` so the app can run without a network request for the UI library.
