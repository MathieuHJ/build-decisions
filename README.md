# Build decisions

An unofficial concept for the Vercel dashboard. Not affiliated with Vercel.

**Live demo** · [https://mathieuhj.github.io/build-decisions/](https://mathieuhj.github.io/build-decisions/)

![The Elastic notice compares 33 seconds saved with 3.75 times the cost per build.](demo/assets/preview.png)

## The problem

A build machine gets bigger overnight. The next build finishes sooner, but did it save enough time to justify the higher price? The person paying for it needs a way to tell, and a way to change course.

## Three design decisions

1. **Show the rate first.** The price changes immediately. Wait for comparable builds before claiming a time saving.
2. **Put time beside cost.** Compare the last 20 warm production builds before the change with the first 20 after it. Keep the ranges one click away.
3. **Make the limit reversible.** Reprice the last week before saving. Let the machine grow past the limit to prevent a failed build.

## Assumptions

All builds are fictional. Each build rounds up to a whole minute at $0.0035 per CPU minute. The estimate holds durations fixed and leaves out credits and regional differences. A smaller machine could run longer. The speed limit is a design proposal.

## Run locally

Use Node.js 24. From the repo root, run `npm start` and open [localhost on port 8000](http://127.0.0.1:8000/). The `demo/` directory is plain HTML, CSS and JavaScript. It needs no installation or build.

Choose **Just changed**, then **After 2 days**. Open **Speed limit** and try 8 vCPUs.

Run `npm test` for the unit tests. To check the browser at 390 and 1360 pixels, run

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run smoke
```

## Sources and assets

- [Owner feedback](https://community.vercel.com/t/elastic-build-machines-feedback-thread/49515), [build pricing](https://vercel.com/docs/builds/managing-builds), [machine sizes](https://vercel.com/changelog/elastic-build-machines-can-now-select-a-14-vcpu-machine) and the [project API](https://vercel.com/docs/rest-api/projects/update-an-existing-project).
- [Geist and Geist Mono](https://www.npmjs.com/package/geist/v/1.10.0) ship under the [SIL Open Font License 1.1](demo/assets/Geist-LICENSE.txt).
- [Lucide](https://www.npmjs.com/package/lucide-static/v/1.97.0) icons include [ISC and Feather MIT notices](demo/assets/Icons-LICENSE.txt).

In the US and other countries, Vercel, the Vercel design, Next.js and related marks, designs and logos are trademarks or registered trademarks of Vercel, Inc. or its affiliates. See the [brand guidelines](https://vercel.com/geist/brands).

## Licence

Original code and content are available under the [MIT License](LICENSE). Geist and Geist Mono remain under the [SIL Open Font License 1.1](demo/assets/Geist-LICENSE.txt), and Lucide icons remain under the [ISC and Feather MIT licences](demo/assets/Icons-LICENSE.txt).
