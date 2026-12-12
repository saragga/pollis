# Read, Edit and Write Google Sheets: Authentication

Read, Edit and Write Google Sheets reaches your spreadsheets as you, after you sign in to Google. Google lets an application ask for that only through an OAuth client, made in a Google Cloud project of your own: free, made once, and used by every run afterwards.

## What Does Google Sheets Need before Julia Can Sign In?

Google Sheets needs an OAuth client of type **Desktop app** in a Google Cloud project, with the Google Sheets API turned on, and its two values on the Credentials line of the page: the client ID, ending in `.apps.googleusercontent.com`, and the client secret. The client identifies the application, here your own Julia, to Google; it gives no access by itself. Access comes only when you sign in with your Google account and allow it, and reaches only the spreadsheets that account can open. Google treats the secret of a Desktop app client as a value an installed program carries, not as a password: the protection of the sign-in comes from the code sent back to your own computer and from Proof Key for Code Exchange ([Sakimura, Bradley and Agarwal (2015)](#ref-SBA2015a)).

## How Is the OAuth Client Made in Google Cloud?

1. Open the [Google Cloud console](https://console.cloud.google.com/) with your Google account, and create a project, named as you like.
2. In **APIs & Services** › **Library**, find **Google Sheets API** and click **Enable**.
3. In **Google Auth Platform**, fill in **Branding** (the application's name and your email), choose **External** under **Audience**, and add your own Google account as a test user.
4. In **Clients**, click **Create client**, choose the application type **Desktop app**, give it a name and click **Create**.
5. Copy the **Client ID** and the **Client secret** that Google shows.

The project stays under your account; nobody else's account can sign in through it unless you add them.

## How Are the Client ID and Secret Stored in Pollis?

On the Credentials line below Powered by, click **Google Sheets**: Pollis asks for the client ID, then the client secret, masked. Both are kept in VS Code Secret Storage, encrypted by the system (the Keychain on macOS), never in settings, files or the code of the page. Once both are set, **Google Sheets** turns green, followed by **change** and **clear**. When a tab's code is sent to the Julia REPL, Pollis sets `ENV["GOOGLE_CLIENT_ID"]` and `ENV["GOOGLE_CLIENT_SECRET"]` for the session first, and `google_signin()` reads them from there. Code sent to an editor or a notebook carries neither: set the two variables yourself in that session, or pass `client_id` and `client_secret` to `google_signin`.

## Where Is the Sign-In Kept, and for How Long?

After the first sign-in in the browser, `google_signin()` keeps a refresh token in `~/.pollis/google/token.json`, a file that on macOS and Linux only your user can read, with the client ID it belongs to. Each later run asks Google for an access token from it, valid for an hour and renewed on its own, so the browser does not open again. While the project's publishing status is **Testing**, Google lets a refresh token live 7 days, after which `google_signin()` opens the browser again. Publishing the application, under **Audience**, lifts that limit; Google then shows a warning at sign-in that it has not verified the application, which you pass with **Advanced** for your own project.

## How Is the Sign-In Withdrawn?

`google_signout()` withdraws the sign-in at Google and deletes `~/.pollis/google/token.json`; the next `google_signin()` opens the browser again. The access can also be removed from the Google account itself, under **Security** › **Your connections to third-party apps and services**, where the application appears with the name given under **Branding**. Clearing the credentials on the Credentials line deletes the client ID and secret from Pollis, but leaves a sign-in already kept until it is withdrawn. Deleting the OAuth client in Google Cloud ends every sign-in made through it.

## References

<a id="ref-SBA2015a"></a>Sakimura, N., Bradley, J. and Agarwal, N. (2015). Proof Key for Code Exchange by OAuth Public Clients. *RFC 7636*. [doi:10.17487/RFC7636](https://doi.org/10.17487/RFC7636)

## See Also
- [Overview](overview.md)
- [Factsheet](factsheet.md)
