# Design: Locator

## Technical Approach
Find OpenStreetMap names inside the address text. No outside service.

```mermaid
flowchart LR
  a[/address/] --> w[words without accents] --> f[find known names] --> o[order them] --> k{district known?}
  k -- yes --> in[keep points inside the district] --> pin[/middle point of the name/]
  k -- no --> one[take a name that lies in one place] --> pin
  in -. none inside .-> centre[/district centre/]
  one -. every name is spread out .-> none[/none/]
```

- Code: `backend/src/modules/locator/map-names/`. `locate.ts` indexes the names; `districts.ts` holds 16 district centres and radiuses, typed by hand.
- Map data: `extractor/address-rules/geo.json` (OpenStreetMap, ODbL): 20,636 street names, 1,825 buildings, 1,283 places.
- A real address service can replace this behind the same call.

## Measured on 2026-12-30
On 608 collected homes: 528 placed on a named thing (492 street, 33 area, 3 building), 24 at a district centre, 56 with no point. 30 addresses were read against the matched names by hand. Whether pins are right on the ground is not measured. Half of addresses take under 0.03 ms, the slowest 3 ms, and loading the map takes 0.1 s.

## Architecture Decisions

### Decision: Names from a map file, not an address service
Free and works offline. Given up: house numbers, so a pin is only somewhere on the street. An address service (Goong, Google) was not tried. Chosen by Claude; the system plan still names Photon then Goong as unconfirmed. Look again when wrong pins show up often.

### Decision: Pin in the middle of the matched street
Most posts name a street, not a house (492 of 608). An approximate pin that is marked as such is more useful than no pin. Given up: on a long street it can be far from the home. Chosen by Claude.

### Decision: A shared street name with no district gets no pin
A wrong pin is worse than none. Given up: more listings wait for the owner. Taking the first place was passed over; how often it would have been right is not measured. Chosen by Claude.

### Decision: A one-word name counts only after a road word
Single words are too often ordinary words. Given up: some real streets are missed. Chosen by Claude.

### Decision: A village sharing a street's name is used only within 12 km of the centre
Six pins had landed 27 to 40 km away. The limit removed them and kept about 20 places that look right. Never using such a village, or always using it, were passed over. Chosen by Claude.
