# Rental post extractor

Turns raw Facebook rental posts into JSON listings with LFM3 1.7B in llama.cpp. Plain Node, no npm packages, no transformers.

## Run it

1. Start the model (llama.cpp b13662 or newer, `LFM3-1.7B-QAD-Q4_0.gguf` from LiquidAI/LFM3-1.7B-GGUF). Make the `slots` folder first.

       llama-server -m models/LFM3-1.7B-QAD-Q4_0.gguf --host 127.0.0.1 --port 8300 -ngl 99 -np 8 -c 65536 -fa on --jinja --cache-ram 0 --ctx-checkpoints 0 --slot-save-path slots/

   `-np` must be twice `PARALLEL` (4 posts at a time by default). `--ctx-checkpoints 0` makes prefill faster, and `--cache-ram 0` keeps memory use down.
2. `LLAMA_URL=http://127.0.0.1:8300 node extract.mjs posts.json listings.json`

`posts.json` is a list of posts with `text`, and `posted_at` for dates like "15/1". Exact copies are read once. One post can give several listings.

## How it works

1. **Kind of post.** The model scores one quote and every line, and a small word classifier (`kinds.json`) adds its own score.
2. **Fields.** Each kind has its own schema. All keys and brackets are prefilled. For most fields the model copies a quote from the post, and GBNF lets it copy only words that are there.
3. **Values.** The quote is read again on its own: every allowed answer is scored with two prompts, and the best one wins. "Not stated" becomes `null`.

Instructions and examples are saved in `slots` after the first run, so they cost nothing per post.

## Files

- `fields.mjs`: the schemas, hints and allowed values.
- `examples.mjs`: made-up example posts and phrases.
- `extract.mjs`: the prefill loop. `text.mjs`: prices, fees, areas, dates and phones found in a post.
- A hidden price is stored as written (`"5x"`, `"2,x"`).
- `kinds.mjs`, `labels.mjs`, `learn-kinds.mjs`: the classifier, its labels, and how to train it again (`node learn-kinds.mjs`, a few seconds).
- `score.mjs`: the scorer. `node score.mjs test15`; add `ORACLE=1` to give it the right kind.
- `sets.mjs`, `g1.json`, `g2.json`: hand-labelled posts. They hold real addresses and phone numbers, so they are not in Git; `score.mjs` and `learn-kinds.mjs` need them.

Saved JSON has no `null`: a field that is missing means null (the post does not say). `false` and `0` are real answers and are kept.
