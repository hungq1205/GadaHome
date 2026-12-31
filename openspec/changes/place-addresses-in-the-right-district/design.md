# Design

The smallest fix for each gap:

| Gap | Fix |
| --- | --- |
| District spellings | tidy the district before looking it up |
| Circles | district outlines from OpenStreetMap |
| Nearby names | answer `area` when the match came after a "near" word |
| Bare district name | skip street names that are also district names unless a road word precedes them |
