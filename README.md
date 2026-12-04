# Fluent in Nine website

The website for Fluent in Nine, an Enneagram practice by Katie Hill, Certified Enneagram Facilitator. It's served by GitHub Pages at https://www.fluentinnine.com.

## Pages
- `index.html` is the home page: the motto, the five-part practice, and the two paths.
- `about.html` is Katie's bio page, with her photo (`images/katie-hill.jpg`) and a short third person bio for programs.
- `teams.html` covers workshops for teams and organizations, with pricing and how to request a quote.
- `individuals.html` covers sessions, packages, and the free discovery call for individuals and couples.
- `printables.html` is the public Printables page. PDFs for it go in a `printables/` folder.
- `resources.html` is the Participant Resources page. It is encrypted and asks for the workshop code. Do not edit it by hand (see below).
- `404.html` is the page shown for broken links.

## Participant Resources (locked page)
The readable copy of the Resources page lives only on Katie's E drive, at `E:\Fluent in Nine An Enneagram Practice\Resources (FIN website behind code)\resources-unlocked.html`. It is never committed here, and `.gitignore` blocks it as a safety net.

To publish a change: edit the unlocked copy, then run
`FIN_CODE="the-code" node tools/lock-page.mjs path/to/resources-unlocked.html`
and commit the new `resources.html`. Only the content between the `LOCKED CONTENT` markers is encrypted (AES-256-GCM, key from PBKDF2-SHA256). The header and footer stay readable.

`tools/lock-config.json` holds the salt and is not secret. Keep it unchanged while the code stays the same, so participants who chose "Remember me" stay unlocked. When the code changes, add `--new-code` to the command.

The code itself is never written in this repo.

## Editing
All styles live in `css/style.css`. The brand colors are set at the top of that file. To change copy, edit the HTML files directly. GitHub Pages republishes within a minute or two after each commit to `main`.

## Domain
The `CNAME` file holds `www.fluentinnine.com`. DNS for the domain is managed in Cloudflare.
