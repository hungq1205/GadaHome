# Downloads the Hanoi names from OpenStreetMap (Overpass API). Ran on Colab on 2026-12-24; this session cannot reach those hosts.
import requests, json, time
def q(body):
    for url in ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']*2:
        try:
            r = requests.post(url, data={'data': '[out:json][timeout:240];area["ISO3166-2"="VN-HN"]->.hn;' + body}, headers={'User-Agent': 'street-names/1.0'}, timeout=260)
            if r.ok and r.json().get('elements'): return r.json()['elements']
            print(url, r.status_code, r.text[:200])
        except Exception as e: print(url, e)
        time.sleep(10)
    raise SystemExit('no answer')
names = lambda els: sorted({e['tags']['name'] for e in els if 'name' in e.get('tags', {})})
out = {'streets': names(q('way(area.hn)["highway"]["name"];out tags;')),
       'buildings': names(q('(way(area.hn)["building"~"apartments|residential"]["name"];way(area.hn)["landuse"="residential"]["name"];relation(area.hn)["landuse"="residential"]["name"];);out tags;')),
       'places': names(q('(node(area.hn)["place"~"quarter|neighbourhood|suburb|village|hamlet"]["name"];);out tags;'))}
json.dump(out, open('names.json', 'w'), ensure_ascii=False)
print({k: len(v) for k, v in out.items()})
