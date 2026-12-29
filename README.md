# RUNOBICIE

Pojedynki magów 1 na 1 z botem. Czary rzucasz, rysując runy myszką. Three.js, bez zewnętrznych assetów (tekstury, modele i dźwięki powstają w kodzie).

**Zagraj w przeglądarce: https://xmichsenx.github.io/runobicie/** (komputer z myszką, WebGL 2)

## Uruchomienie lokalne

- `npm install`, potem `npm run dev` i http://localhost:5188
- `npm run build` tworzy jeden plik `dist/index.html`, który działa po dwukliku
- Każdy push na `main` publikuje grę na GitHub Pages

## Sterowanie

| | |
|---|---|
| Mysz | celowanie |
| PPM (przytrzymaj) | rysuj runę (celownik stoi w miejscu), puść = rzuć czar |
| WASD / spacja / Shift | ruch / skok / zryw (2 ładunki) |
| M / Esc | muzyka / pauza |

## Gdzie co zmienić

- `src/spells.js` – obrażenia, koszt many, cooldowny
- `src/bot.js` – przeciwnicy, poziomy trudności, teksty
- `src/shapes.js` – kształty run i rozpoznawanie (`npm test` mierzy skuteczność)
- `src/arena.js` – układ areny; `src/ink.js` i `src/pipeline.js` – styl graficzny
- `test/harness.js` – sterowanie grą krok po kroku z konsoli przeglądarki (tryb dev)
