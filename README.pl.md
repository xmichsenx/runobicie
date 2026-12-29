# RUNOBICIE

*[English version](README.md)*

Pojedynki magów 1 na 1 z botem w komiksowym stylu z konturami tuszem. Czary rzucasz, rysując runy myszką. Three.js, bez zewnętrznych assetów: tekstury, modele i dźwięki powstają w kodzie.

**Zagraj w przeglądarce: https://xmichsenx.github.io/runobicie/** (komputer z myszką, WebGL 2)

## Sterowanie

| Klawisz | Działanie |
|---|---|
| Mysz | celowanie |
| PPM (przytrzymaj) | rysuj runę (celownik stoi w miejscu), puść = rzuć czar |
| WASD / spacja / Shift | ruch / skok / zryw (2 ładunki) |
| M / N | włącz lub wyłącz muzykę / wycisz wszystko |
| Esc | pauza i opcje dźwięku |

## Język i dźwięk

Gra startuje po angielsku. Na polski przełączysz ją przyciskami EN / PL w menu. Głośność ogólną, muzyki i efektów ustawisz osobno w menu albo w pauzie.

## Uruchomienie lokalne

```sh
npm install
npm run dev     # http://localhost:5188
npm run build   # jeden plik dist/index.html, działa też po dwukliku
npm test        # skuteczność rozpoznawania run
```

Każdy push na `main` publikuje grę na GitHub Pages.
