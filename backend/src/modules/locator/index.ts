// The only way into Locator. Which version finds points is chosen here.
export { addressSearch, coded, createLocator, taker } from './address-search/locate.ts';
export { bareName, districtEstimate, estimated, onlyDistrict } from './address-search/estimate.ts';
export { geocoder, type Found, type Known as KnownAddress, type Precision } from './address-search/search.ts';
export { suggester, type Entry as Suggestable, type Suggestion } from './address-search/suggest.ts';
export { alleyOnly, fold, nameless, parse, type Parts } from './address-search/address.ts';
export { area } from './address-search/area.ts';
// the first version, map names alone
export { createLocator as createNameLocator, km, words, type Candidate, type Match, type NameMap, type Spot } from './map-names/locate.ts';
export { DISTRICTS } from './map-names/districts.ts';
