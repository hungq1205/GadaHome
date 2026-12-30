Rule-based and learned address extraction from rental posts.
    python3 run.py     # scores every method against the hand labels, writes results/found.json (needs python-crfsuite)
    python3 page.py    # builds page/index.html + page/data.json from those results
rules.py = rules + OpenStreetMap names (names.json); tagger.py = the CRF tagger; template.html = the page.
