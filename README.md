# AC-2137

Gra przeglądarkowa w three.js. Lecisz nad polem walki w krążącym samolocie, patrzysz przez termowizję albo telewizję nocną i osłaniasz ludzi na ziemi ogniem z trzech dział. Misje, postacie, teksty, mapy i dźwięk są własne.

| Misja | Zadanie |
|---|---|
| Przełęcz | Doprowadź oddział z karetkami do następnej wsi przez las pełen zasadzek. |
| Port | Utrzymaj nabrzeże, aż prom z cywilami odpłynie. |
| Rozlewisko | Zatrzymaj ciężarówki uciekające groblami i oszczędź te z jeńcami. |
| Solnisko | Doprowadź załogę rozbitego samolotu przez sól, na której termowizja nie widzi ludzi. |
| Szyb Czwarty | Osłaniaj strażaków przy płonącym szybie, który oślepia kamery. |
| Strefa przemysłowa | Zniszcz zbiorniki paliwa, nie zabijając robotników. |
| Stacja Biel | Utrzymaj dwa oddalone posterunki na lodzie. |
| Przeprawa | Przeprowadź mieszkańców przez most i zniszcz go we właściwej chwili. |

Misje odblokowują się po kolei. Warunki każdej z nich podaje odprawa. Zbyt wielu zabitych przez Ciebie cywilów lub sojuszników zawsze oznacza porażkę.

## Uruchomienie

Potrzebny jest Node.js 26.

```
npm install
npm run dev
```

Gra działa pod http://localhost:5173, a edytor map i misji pod http://localhost:5173/editor.html.

| Polecenie | Co robi |
|---|---|
| `npm run dev` | serwer deweloperski z podglądem na żywo i zapisem z edytora do projektu |
| `npm run phone` | to samo, ale widoczne w sieci domowej; adres dla telefonu wypisze konsola |
| `npm run check` | sprawdza mapy, misje, teksty i modele |
| `npm run build` | buduje wersję produkcyjną do `dist` |
| `npm run preview` | uruchamia zbudowaną wersję z `dist` |
| `npm run assets` | składa `public/models.glb` z paczek w `assets-src` |

Przydatne adresy:

- `/?mission=works` otwiera od razu wybraną misję; nazwa to plik z `src/missions` bez rozszerzenia,
- `/?unlocked` odblokowuje w menu wszystkie misje, dopóki jest w adresie; wygrane zapisują się jak zwykle,
- `/?mission=local` otwiera misję, którą ostatnio uruchomiono z edytora w tej przeglądarce.

## Sterowanie

| Akcja | Mysz i klawiatura | Telefon |
|---|---|---|
| Celowanie | ruch myszy | jeden palec |
| Strzał | lewy przycisk, można przytrzymać | OGIEŃ |
| Zoom | rolka albo szczypanie na touchpadzie | dwa palce |
| Działo 25, 40, 105 mm | 1, 2, 3 | kółka wokół przycisku OGIEŃ |
| Kamera | C | ikona na dole po lewej |
| Białe albo czarne ciepłe | T | ikona na dole po lewej |
| Śledzenie swoich | F | ikona na dole po lewej |
| Pauza | P albo Esc | ikona u góry po lewej |

## Stack

| Warstwa | Narzędzie |
|---|---|
| Grafika | three.js (WebGL2), własne shadery obu kamer |
| Fizyka | Rapier (WebAssembly): ciała, wraki, gruz |
| Dźwięk | Web Audio, wszystkie dźwięki powstają w kodzie |
| Interfejs | zwykły HTML i CSS, bez frameworka |
| Język | JavaScript, moduły ES, bez TypeScriptu |
| Budowanie | Vite |
| Modele | glTF, upraszczane przez glTF Transform i meshoptimizer |
| Zapis postępu | localStorage przeglądarki, bez serwera i kont |

## Wdrożenie na Vercelu

Wersja produkcyjna to same pliki statyczne. Ustawienia są w `vercel.json`: Vercel uruchamia `npm run check` i `npm run build`, więc zepsuta mapa zatrzyma wdrożenie.

Przez GitHuba: wypchnij repozytorium, w Vercelu wybierz „Add New Project” i wskaż repozytorium. Niczego nie trzeba ustawiać ręcznie. Każdy push na `main` trafi na produkcję, a inne gałęzie dostaną adresy podglądu.

Bez GitHuba, z katalogu projektu:

```
npx vercel
npx vercel --prod
```

Pierwsze polecenie poprosi o zalogowanie i da adres podglądu, drugie wdroży produkcję.

Edytor działa także na Vercelu, ale bez zapisu do projektu. Misję można tam wypróbować i pobrać jako plik.

Na telefonie strzelasz poziomo, a menu, odprawa, pauza i wynik działają też w pionie. Po obróceniu do pionu gra się zatrzymuje. Na Androidzie obrócenie telefonu włącza pełny ekran. Na iPhonie dodaj stronę do ekranu początkowego (Udostępnij, Do ekranu początkowego) i uruchamiaj grę stamtąd. Jakość „niska” włącza się sama na ekranach dotykowych, zmienisz ją w ustawieniach.

## Dokumentacja

- [Mapa kodu](docs/mapa-kodu.md): co gdzie leży i jak to działa razem
- [Rozbudowa](docs/rozbudowa.md): jak dodać mapę, misję, pojazd, model, cel albo tekst

## Zasoby

Modele pochodzą z paczek [Kenney](https://kenney.nl) na licencji CC0: Car Kit, City Kit Industrial, Nature Kit i Watercraft Kit. Paczki źródłowe nie są w repozytorium. Do zmiany modeli trzeba je rozpakować w `assets-src` tak, jak wskazują ścieżki w `src/config/assets.js`.
