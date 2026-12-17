**Live: https://sjgant80-hub.github.io/kar-konomi-grading-rubric-fallform/**

# kar-konomi-grading-rubric-fallform

## What it is

Turn the konomi grading rubric into a single-HTML fallform form, so grading a konomi build produces a sealed slip you paste back instead of a loose spreadsheet. Each score travels in the link, SHA-256 sealed, with no server. First step: Take the konomi-rubric questions and lay them out as fields in one fallform HTML page. Why: It makes every konomi grade portable and tamper-evident without standing up any backend.

The logic lives in `kernel.mjs`: pure functions, no network, no storage. The page (`index.html`) carries that same file, copied in byte for byte, so the page runs exactly the code the tests check. It works offline.

## Run the tests

```
node --test kernel.test.mjs
```

Node 18 or newer; nothing to install. The tests were also put through a mutation gate (the code broken on purpose, one point at a time) and caught every break before this was published.

## Limits

- This is the first, smallest working piece of the idea, not the whole of it.
- It was built by Kar unattended, at night; a person has not reviewed it.
- It keeps nothing: no account, no server, no storage. Close the page and the inputs are gone.
- Passing tests show the code does what its tests say, and no more.

Built by Kar for AI Native Solutions.
