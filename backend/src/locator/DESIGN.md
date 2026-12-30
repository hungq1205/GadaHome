# Locator

Job: turn the address words of a post into a map point, and say how exact it is.
Takes: address text and district, either may be missing.
Gives: latitude, longitude, the matched name, and `building`, `street`, `area`, `district` or `none`.
When it fails: returns the district centre when the district is known, else no point.
Rules it keeps: numbered alley names are ignored. A one-word name counts only after a road word. "Gần X" ranks last. A name shared by several places needs a district. A village that shares its name with streets is used only within 12 km of the centre.
Stand-ins: name matching on the OpenStreetMap file in `extractor/address-rules/geo.json`, and hand-typed district centres. A real address service replaces it behind `createLocator`.
Not checked: most pins on a map. On a long road a pin can be far from the home.
