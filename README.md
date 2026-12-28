# RevOps backlog sorter

Sort a RevOps backlog on one page. Two questions decide what to build first, and whether AI, automation or a person should run it.

**[Try it live](https://machinepixel.com/sorter)**

![A sorted backlog: six items placed on an impact and effort grid, then along a curve from AI to automation to manual, with a results table](docs/screenshot.png)

## The two questions

**1. Is it worth doing now?** Drag each item onto an impact and effort grid.

| | Low effort | High effort |
|---|---|---|
| **High impact** | Quick win: do first | Big bet: after the quick wins |
| **Low impact** | Fill-in: when there's spare time | Time sink: skip it, or shrink it |

**2. Who should run it?** Only quick wins and big bets get this far. Place each one by what a mistake would cost.

| Runs it | When a mistake is | Example |
|---|---|---|
| AI | cheap and easy to catch | reads a website, writes a short brief |
| Automation | noticeable but fixable | checks lists, routes leads |
| A person | a lost deal or relationship | your biggest accounts |

The results table fills itself in from where the numbers sit.

## Using it

- **On a call:** click "Start with five questions", type the answers, then drag the numbers together.
- **On your own:** click any text in the example and type over it.
- **To share:** "Copy link" packs the whole board into the URL. "Print or save PDF" gives you one Letter page.

There is no server and no account. Your board stays in your browser unless you share the link. Anyone with that link can read the board, so keep private details out of it.

## Run it yourself

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `dist/` that you can host anywhere.

The rules are in [`src/model.ts`](src/model.ts). Change `AI_MAX` and `AUTO_MAX` to move the lines between AI, automation and a person.

## Credits

Built by [JW Cheng](https://www.linkedin.com/in/jwcheng) at [Machine Pixel](https://machinepixel.com). The oversight curve is adapted from Winning by Design's research on human-in-the-loop AI in go-to-market.

MIT licensed.
