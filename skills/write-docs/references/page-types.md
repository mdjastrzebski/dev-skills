# Page types

Read this before you draft. Give each page one type and one goal. Use the template of the type. The tooling of the project (components, frontmatter, tabs, collapsible blocks) wins over the markup here. With no docs tooling, use plain Markdown.

Split docs by reader goal: learn (tutorial, quickstart), tasks (guide, troubleshooting), lookup (reference), and understanding (explanation). Do not mix goals on one page.

Every page: starts with what and why, holds one topic, uses task or question headings, hides details, and ends with next links.

## Landing page (README or docs home)

Goal example: "Tell a visitor what the project is, and send them to the right page."

1. Title and a one-line summary.
2. Two plain sentences on what the project is and who uses it. Place it next to a thing that the readers know, for example "an SDLC toolkit, like the steps of a software factory".
3. One real code sample that shows the project at work.
4. "Why": what the project gives that other options do not. Use a short paragraph or a list.
5. "How it works": only what is specific to this project. Do not explain general concepts that the readers already know.
6. "Get started": links to the quickstart, the guides, and the reference.

Parts 3 to 5 are optional. Add one only when it gives the readers a fact that the rest of the page does not. A short page that the readers read to the end is better than a full template.

### Collection README

For a collection (skills, plugins, components, templates), use this order: a short intro, "Get started", the catalog, and an optional typical flow.

- Catalog rows: start with a verb that says what the item does: "Writes or improves user-facing docs with focused review passes." Keep a row to one short sentence. Leave out process details, such as the number of commits. Name the column "What it does".
- Typical flow: a numbered list of the items in the order that a reader uses them.

### Owner's voice

A personal or small-team project can speak in the first person of its owner: what the project is to them, and how they keep it up to date. Ask the owner for these lines. Do not write a motive or a story for the owner. Use their words, and fix only spelling and grammar.

Add an agent path (a setup prompt) only when the project has one or the user asks. Put it after the human path.

## Quickstart

Goal example: "Take a new user from install to a first working result."

1. What the project is, in one or two sentences.
2. Minimum requirements. Hide long lists in a collapsible block or a note.
3. Install. Use tabs for each package manager or framework.
4. A first working result: the smallest sample that runs, and what the reader sees.
5. Next links.

Offer two paths only when both exist: a prompt for a coding agent, or manual steps. Show the manual steps first.

## Tutorial

Goal example: "Teach a beginner to build a small app, one concept at a time."

1. Intro: what the reader builds in this chapter.
2. "You will learn": a short bullet list.
3. Sections: one step each. Show code first, then explain.
4. Callouts: Pitfall (a common mistake), Note (a small fact), Deep Dive (an advanced detail, collapsed).
5. Recap: a short list of what the reader learned.
6. Challenges: one to three small tasks.
7. Next link to the next chapter.

## Guide (how-to)

Goal example: "Show how to rerun a test while you fix it."

1. Title as a task: "Rerun a test while you fix it".
2. One sentence: what the reader gets, and when to use it.
3. Requirements, only when they are not obvious.
4. Steps. Each step is one action, with a minimal sample.
5. Variations and edge cases, as short sections with task headings.
6. Next links.

## Reference

Goal example: "Let a reader look up the signature, the options, and the caveats of one API."

1. One sentence: "`X` lets you Y."
2. The signature or a call sample.
3. Parameters: name, type, default, and one sentence each.
4. Returns: type and meaning.
5. Caveats or remarks: limits and traps.
6. Usage or example: a minimal sample first, then more.
7. Troubleshooting: symptom headings.

Hide long type definitions in a collapsible block. Mark version-specific parts with a version badge.

## Explanation (concept)

Goal example: "Explain why steps replay from a recorded state, so that a reader can predict the behavior."

1. One sentence that defines the concept.
2. Why it exists: the problem it solves.
3. How it works: a small diagram or a minimal sample first, then the model in short steps.
4. Trade-offs and limits.
5. Terms that the page defines, with links to the glossary.
6. Next links to the guides and the reference.

## Troubleshooting

Goal example: "Help a reader fix the three most common setup errors."

1. One sentence: what the page covers.
2. One section for each problem. The heading is the symptom, in the reader's words: "I updated the state, but the screen does not change".
3. In each section: the cause in one or two sentences, then the fix as steps or a sample.
4. A last section: where to ask for help, with a link.
