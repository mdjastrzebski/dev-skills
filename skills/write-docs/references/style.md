# Style rules

Read this before you draft. These rules come from docs that work (react.dev, Reanimated, React Navigation, e2e.com) and from one docs set that does not work (a "word flood").

The main readers are humans. Write for them first. If the project has its own style guide, it wins where it conflicts with this file. If the project's voice is already good, keep it. The readers and voice in the approved plan decide the tone: plain means clear, not dry.

## Targets

These targets are soft. `scripts/docs-stats.mjs` measures the first four.

| Target            | Value                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sentence          | 25 words or fewer                                                                                                                                             |
| Paragraph         | 4 sentences or fewer                                                                                                                                          |
| Heading depth     | 3 levels or fewer                                                                                                                                             |
| Page length       | Landing 700 words, quickstart 800, guide 1200, tutorial chapter 1500, explanation 1500. Split a longer page. Reference pages are long, but split them by API. |
| Idea per sentence | One                                                                                                                                                           |

## Page and section rules

- Split docs by reader goal: learn (a path), guides (tasks), reference (lookup). One page serves one goal.
- Open each page with what the thing is and why a reader cares. Do not open with rules, setup, or history.
- On guides and tutorials, write headings as tasks or questions: "Rerun a test while you fix it", "Why a step was not replayed". In troubleshooting, write headings as symptoms: "I updated the state, but the screen does not change". On landing and reference pages, short labels are fine: "Skills", "Typical Flow".
- Put advanced details in collapsible blocks, callouts, or "Deep Dive" sections. Do not show them in the main flow.
- End each page with "Next" links. Add a recap only to a long tutorial chapter.
- Link each term to a glossary or concept page on first use. When no page exists, define the term in the sentence.
- Mark version-specific features with a version badge or a short note, such as "Added in 2.0".
- Write boilerplate once on one page. Link to that page from other pages.

## Sentence rules

- Define the thing in the first sentence: "`useState` is a React Hook that lets you add a state variable to your component."
- Use the second person ("you"), the present tense, and the active voice.
- Write one idea in each sentence. Split a sentence that holds many rules, inline code, parentheses, or semicolons.
- Write full sentences. Do not write fragments with no verb.
- Define each jargon word on first use, or use a plain word. Do not use project-private words without a definition.
- Use one name for one thing on all pages.

## Code rules

- Show code before the rules that explain it. Put the first sample near the top of the page.
- Keep each sample minimal and runnable. A reader can copy and paste it.
- Highlight the changed lines when the docs tooling can do it.
- Mark do and don't samples in the code, with comments such as `// don't do this`, or with a mark such as a check or a cross.
- Show tabs for package managers or frameworks when the steps differ.

## Word flood: what to avoid

- No plain statement of what the project is. Fix: add a one-line summary and two plain sentences on the landing page.
- The same agent-only text at the top of every page. Fix: put it on one page, and link to it.
- A long agent prompt before any human explanation. Fix: write the human path first. Add the agent path after it, and only when the project has one or the user asks.
- A very long page (thousands of words) with nothing hidden. Fix: split the page and hide details.
- Rules before examples. Fix: show the sample, then explain it.

## Agent aids

Add agent aids only when the project already has them or the user asks. Agent aids are a setup prompt for a coding agent, `llms.txt`, and `.md` copies of pages. Put them after the human path. Do not repeat them on each page.

## Agent writing tells

Agents leave typical marks in text. Do not write them. Each line gives the tell and its fix.

- Filler openings and closings: "In this guide, we will…", "Let's dive in!", "Are you ready?", "In conclusion", "Happy coding!". Fix: start with the fact, and stop when the content ends.
- Hype and empty adjectives: "powerful", "seamless", "robust", "comprehensive", "cutting-edge", "effortless". Fix: state what the thing does, or remove the word.
- Words that judge the reader's task: "simply", "just", "easily", "obviously". Fix: remove them.
- Agent vocabulary: "delve", "leverage", "utilize", "ensure", "streamline", "harness", "navigate the complexities". Fix: use the plain word ("use", "check", "make").
- Signposting: "It's important to note that", "It's worth mentioning", "Note that" at the start of each paragraph. Fix: state the point. Use a callout only for a real warning.
- Contrast framing: "It's not just X, it's Y", "X isn't about A, it's about B". Fix: say what X is.
- Forced groups of three: "fast, flexible, and reliable". Fix: keep only the items that are true and matter.
- Em-dash chains, and packed parentheses or semicolons. Fix: split into short sentences.
- Bold on many phrases in each paragraph, emoji in headings, a heading for each short paragraph. Fix: bold only key terms. Use headings only for sections that a reader looks for.
- Lists of bullets with bold leads, most often three bullets in each list. Fix: write a short paragraph, or a plain list with the number of items that is true.
- Catchy phrases and idioms: "heavy lifting", "hands on the wheel", "Look, don't touch". Fix: state the fact.
- Lead-in phrases: "Think of X as…", "Here is what…". Fix: start with the fact.
- Page-purpose openers: "This page takes you from X to Y". Fix: when the title already says the purpose ("Install"), start with the first section.
- Sentences that all have the same length and shape. Fix: mix short and long sentences, while you keep the targets.
- Feature descriptions with no real output. Fix: show a real result from the project, or remove the claim.
- Telegraphic fragments with no verb, such as "The only required reading; the rest is lookup." Fix: write full sentences.
- Summaries that repeat the page. Fix: end with next links, or add a recap only to a long tutorial.
- Hedging and over-qualifying: "may potentially", "in most cases, generally". Fix: state the fact and its real limit once.
- Audience openers: "Whether you're a beginner or an expert…". Fix: name the reader in the page goal, not in the text.
- Boilerplate repeated on every page. Fix: put it on one page, and link to it.
