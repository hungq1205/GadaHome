# Sentence search

Job: turn a typed wish into filters. It does not search.

## Takes and gives

Takes the sentence, the addresses of the loaded listings and the kinds already chosen. Gives kind, bedrooms, price range, amenities, district and street. Anything not said stays empty.

## When it fails

Words it does not understand set no filter, but the search page still matches the typed text against names and addresses; the normal filters still work. It does not yet say which words those were.

## Rules every version follows

Never guess a kind from the wording alone. A street is used only if a listing has it.

## Tests every version must pass

`web/test/sentence-search.test.js`.

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `word-rules` | yes | every keystroke, in the browser | the only version |

## Decisions

### 2026-12-30 A price that no chosen kind can have searches houses and rooms
Passed over: ignore the price, or guess rooms
Why: the price the person typed still applies
Who: Claude chose it
Look again when: it surprises people
