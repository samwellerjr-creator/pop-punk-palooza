# Pop Punk Palooza

Static website for https://pop-punk-palooza.pages.dev/. Publish the contents of `dist/`.

Create a private GitHub repository named `pop-punk-palooza`. Push the extracted files, including `.github/workflows/deploy.yml`, to its `main` branch.

Under GitHub Settings → Secrets and variables → Actions, add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Use a token with Cloudflare Pages Edit access for the Cloudflare account that owns the project. Verify the production branch in Cloudflare's project settings. If it differs from `main`, change the Wrangler `--branch` argument to match it before running the workflow.

Run Deploy Pop Punk Palooza from the Actions tab to test production deployment. Future pushes to main will trigger deployment. The workflow publishes site changes, while weekly research and committing news updates require a separate scheduled task.

## News links

When the news index or a story links to the gig guide, use one button: `<a class="button" href="/gigs/">UK Pop Punk Gig Guide</a>`. The UK guide has its own South Coast switch, so do not add a second regional button to news pages. Keep event-specific ticket or promoter links separate.
