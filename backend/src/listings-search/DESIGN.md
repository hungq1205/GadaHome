# Listings search

Job: answer the web app.
Takes: kinds, price range, bedrooms and map box; or a listing number.
Gives: `/search` points, `/cards` cards, `/listings/:id` one listing with contact and post text, `/health`.
When it fails: bad input gets 400, an unknown or hidden listing 404, too many requests 429 with the wait.
Rules it keeps: only published listings. No phone number, post text or poster link outside the details. Details are limited per visitor to 40 a minute and 300 a day, the rest to 120 and 5,000. Expired photo links are left out. At most 5,000 rows.
Stand-ins: the limit counts in memory, so a restart clears it and it works for one server only.
Not checked: speed under load.
