# Rozbudowa

Po każdej zmianie danych uruchom `npm run check`. Wypisze po polsku, czego brakuje i w którym pliku.

## Nowa misja i mapa w edytorze

1. Uruchom `npm run dev` i otwórz http://localhost:5173/editor.html.
2. „Nowa” zakłada pustą mapę z drogą, a „Powiel” kopiuje otwartą misję.
3. Warstwy po lewej to kolejne kroki: mapa, teren, drogi, obiekty, rośliny, jednostki, misja.
4. „Zagraj” otwiera misję w nowej karcie, bez zapisywania do projektu.
5. „Zapisz w projekcie” tworzy `src/maps/<nazwa>.json` i `src/missions/<nazwa>.json`.
6. Dodaj nazwę, miejsce i odprawę do `mission.<nazwa>` w `src/locales/pl.json` i `en.json`.
7. Miejsce w kampanii ustala lista `campaign` w `src/missions/index.js`. Misja spoza listy trafia na koniec.

Trzy rzeczy trzeba dopisać w pliku JSON: trasę ciężarówki ewakuacyjnej (`voyage`), kierunek obrony i drugą linię (`sector`, `inner`) oraz kąt padania światła (`climate.light.from`). Edytor ich nie gubi, a punkty trasy i obrony można potem przesuwać na mapie. Prom dostaje trasę od razu po postawieniu.

Nową misję najszybciej otworzysz przez `/?mission=<nazwa>`, a `/?unlocked` odblokowuje w menu całą kampanię.

## Pola mapy

| Pole | Znaczenie |
|---|---|
| `size`, `area` | bok mapy i promień, w którym można celować (m) |
| `seed`, `relief` | ziarno losowe i wysokość gór |
| `climate` | temperatury, okno termowizji oraz jasność i światło telewizji nocnej |
| `roads` | drogi: szerokość i punkty; droga wylotowa kończy się poza terenem, czyli dalej niż `size / 2`, bo gracz widzi dużo dalej, niż celuje |
| `stamps` | wzniesienia i place o stałej wysokości |
| `sea` | głębokość (`depth`), wysokość lądu nad wodą (`shore`) i obrys morza albo `null` |
| `vegetation` | warstwy roślin: cała mapa, pas przy drogach (`near`) albo okrąg (`zone`) |
| `objects` | budynki i inne modele: położenie i obrót |

## Pola misji

| Pole | Znaczenie |
|---|---|
| `map` | nazwa mapy |
| `goal` | rodzaj celu i jego liczby |
| `victims` | liczba zabitych cywilów i swoich, która kończy misję |
| `escort` | droga, odcinek, tempo i drużyny eskorty |
| `objective` | punkt celu, gdy nie ma eskorty |
| `groups` | grupy ludzi: rodzaj, liczba, miejsce, rozkaz, wyzwalacz; `road` to droga natarcia, a `sector` i `inner` to kierunek obrony i druga linia |
| `vehicles` | pojazdy w kolumnie (`offset`) albo na mapie (`at`), tam z drogą (`road`) albo trasą transportu (`voyage`) |
| `radio` | komunikaty i ich wyzwalacze |

Rodzaje celów (`goal.type`):

| Cel | Kiedy wygrana | Liczby |
|---|---|---|
| `escort` | oddział doszedł do końca odcinka | `squad`, `vehicles`: ilu ma przeżyć |
| `evacuation` | transport z cywilami odjechał | `civilians`, `defenders` |
| `defense` | minął czas | `seconds`, `defenders`, `vehicles` |
| `demolition` | zniszczone wszystkie budynki, które mają `charge` | `seconds`, `defenders` |
| `intercept` | żadna ciężarówka wroga nie jest już w drodze | `escaped`: ile ucieczek przegrywa misję |

W misji `intercept` uciekają pojazdy `hauler`. Każdy rusza po `when` i jedzie swoją `road` do jej końca, więc drogi muszą kończyć się poza `area`. Pojazdy `prison` jadą tak samo, ale wiozą jeńców: nie liczą się do celu, a zniszczony przez gracza to ofiara.

W misji `evacuation` transportem jest jedyny pojazd z `voyage`: prom albo ciężarówka. Zniszczone przęsło mostu odcina cywilów, którzy jeszcze go nie przeszli. Gdy przez to zabraknie ludzi do `civilians`, misja od razu jest przegrana.

Wyzwalacz `when` to `{ "time": 45 }`, czyli sekunda misji, albo `{ "route": 2392 }`, czyli metr drogi, do którego doszła eskorta. W ewakuacji `when` przy cywilach mówi, kiedy ruszają do transportu.

## Nowy model

1. Rozpakuj paczkę w `assets-src`. Licencja musi pozwalać na użycie w grze.
2. Dodaj wpis w `src/config/assets.js`: plik, rozmiar w metrach (`fit`), liczba trójkątów z bliska i z daleka, miejsce ciepła (`warm`), jego zakres (`warmer`) i jasność (`albedo`). Opcjonalnie `cover` to promień osłony dla ludzi, a `sunk` zagłębienie w ziemi.
3. Uruchom `npm run assets`.
4. Dodaj nazwę do `model` w `src/locales/editor.pl.json` i `editor.en.json`.

Drzewo, które ma się przewracać od wybuchu, dopisz do `trees.models` w `src/config/destruction.js`. Budynek, który ma się zawalać, potrzebuje w tym samym pliku wpisu w `buildings`:

| Pole | Znaczenie |
|---|---|
| `health`, `walls` | wytrzymałość i część wysokości, która zostaje jako ściany w chwili runięcia |
| `shelter` | cywile chowają się w środku |
| `charge` | wybucha po zniszczeniu i odpala sąsiednie ładunki |
| `fire`, `blaze` | pali się od początku i jak wielkim ogniem |
| `deck`, `cover` | przęsło mostu: całe przepuszcza, zniszczone zagradza drogę w promieniu pomnożonym przez `cover` |

## Nowy pojazd

1. Dodaj model jak wyżej.
2. Dodaj wpis w `src/config/vehicles.js`: model, strona, wytrzymałość, prędkość i ewentualnie broń. Prędkości używa każdy pojazd, który jeździ poza kolumną.
3. Dodaj nazwę do `vehicle` w obu plikach edytora.

Pojazd z bronią sam szuka celów i zmienia pozycje. Pojazd bez broni jedzie w kolumnie (`offset`) albo swoją drogą (`at` i `road`), wozi cywilów (`at` i `voyage`) lub stoi. Z `afloat: true` pływa.

## Nowy cel misji

1. Dodaj liczby startowe w `src/config/goals.js`, a ich zakres w `limits.goal` w `src/editor/validate.js`.
2. Dodaj logikę w `src/missions/goals.js`: liczniki `status`, `update()` i `outcome()` z powodem wyniku.
3. Dodaj warunki sensownej misji w `src/editor/validate.js`.
4. Dodaj teksty liczników, powodów i warunków z odprawy (`limit`) w `pl.json` i `en.json`, a nazwy celu i liczb w plikach edytora.

## Nowe zachowanie oddziału

Rozkaz to jedna funkcja w obiekcie `orders` w `src/units/squads.js`. Jeśli ma być dostępny w misjach, dodaj go też do `startOrders` w `src/config/tactics.js` i nazwij w plikach edytora. Liczby trzymaj w `tactics.js`.

## Teksty i języki

Klucze są te same w obu językach, `npm run check` pilnuje kompletu. Nowy język wymaga pliku w `src/locales`, wpisu w `src/core/i18n.js`, `src/editor/texts.js` i `tools/check.mjs` oraz dodania do `choices.language` w `src/core/settings.js`.

## Trudność

Najmocniej działają: liczba wrogów i wyzwalacze w pliku misji, celność w `people.js` i progi odwrotu w `tactics.js`. Dobry punkt odniesienia: bez strzelania misja jest przegrana, a gracz wolny i niedokładny nadal ma szansę ją wygrać. Po każdej zmianie rozegraj misję kilka razy, bo losowość jest duża.
