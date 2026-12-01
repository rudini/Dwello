## Session: Dependabot pull requests (#1485, #1472, #1450, #1451)

- [x] Assess the four pull requests against main's run: E2E red on #1485 and #1472 is the date bomb of #1486; #1472 needs a gate approval (granted in #1269); #1450 and #1451 (SvelteKit 3, adapter-node 6) go to #1493, both closed
- [x] #1485 redone on this branch without pdfkit 0.21 (bundled backend crashes on `data.trie`), issue #1492
- [x] Code review round 1: `docs/reviews/deps1485-review-1.md`
- [x] Archive the session; PR superseding #1485: pushed after this archive
