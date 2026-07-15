# Reader Stage 0 Baseline

Stage 0 establishes repeatable verification and measurement for reader work. It does not change reader behavior.

## Commands

Run the complete static and automated test gate:

```sh
npm run verify
```

Run the synthetic reader benchmark:

```sh
npm run bench:reader
```

The benchmark creates all EPUB and CBZ files in a temporary directory, prints one JSON result, and removes the files when it exits. No binary fixture is stored in the repository and no development server is required.

## Automated Test Baseline

The Stage 0 verification run on Node.js v24.18.0 produced:

| Suite | Passed | Todo | Failed |
| --- | ---: | ---: | ---: |
| Client | 33 | 3 | 0 |
| Server | 83 | 0 | 0 |

The three executable todo specifications describe reader progress cases planned for Stage 1:

- finish restoring text progress when the saved chapter no longer exists;
- ignore progress saved for a different content revision;
- prevent an older in-flight save from overwriting a newer position.

They remain todo tests in Stage 0 so the next phase can implement the behavior and turn each specification into an assertion.

## Synthetic Fixture

| Content | Definition | Generated size |
| --- | --- | ---: |
| EPUB | 120 chapters, 48 paragraphs per chapter, 32 images at 256 KiB each | 8,461,226 bytes |
| Manga | 20 CBZ volumes, 24 PNG pages per volume | 20,344,760 bytes |

The fixture content is deterministic, while the temporary file paths and database are isolated for every run.

## Reference Measurement

The following is a single local reference run, not a performance threshold. Wall-clock and heap values vary with the host and runtime; compare trends using several runs on the same machine.

| Operation | Time | Archive reads |
| --- | ---: | ---: |
| EPUB cold open | 65.24 ms | 1 EPUB |
| Cached EPUB chapter switch | 0.13 ms | 0 EPUB |
| Read 12 EPUB resources | 99.55 ms | 12 EPUB |
| Open 20-volume manga series | 17.58 ms | 20 CBZ |
| Render first manga page | 4.61 ms | 1 CBZ |
| Read cached manga page | 0.15 ms | 0 CBZ |

The reference EPUB heap delta was 2.08 MiB. The final heap delta after the manga operations was 1.87 MiB. The benchmark runs explicit garbage collection before each heap sample to reduce noise, but heap deltas remain observational and can vary between runs.

Archive read counts are captured at the `fs.promises.readFile` boundary for `.epub` and `.cbz` files. These counts are deterministic for the current execution path and expose repeated whole-archive loading that later optimization stages should reduce.

## Stage 0 Exit Criteria

- `npm run verify` runs TypeScript checks plus all client and server tests.
- `npm run bench:reader` creates deterministic large-reader samples without committed binaries.
- The benchmark reports cold-open, chapter-switch, resource, manga-series, page-render, heap, and archive-read measurements.
- Progress restoration, content revision, and concurrent-save regressions have executable specifications ready for Stage 1.
