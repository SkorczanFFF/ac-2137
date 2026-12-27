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

Edytor nie ma pól dla wszystkiego. Kurs promu (`voyage`), kierunek obrony (`sector`, `inner`), droga natarcia (`road`) i kąt padania światła (`climate.light.from`) wpisuje się w pliku JSON. Edytor ich nie gubi.

## Pola mapy

| Pole | Znaczenie |
|---|---|
| `size`, `area` | bok mapy i promień, w którym można celować (m) |
| `seed`, `relief` | ziarno losowe i wysokość gór |
| `climate` | temperatury, okno termowizji oraz jasność i światło telewizji nocnej |
| `roads` | drogi: szerokość i punkty |
| `stamps` | wzniesienia i place o stałej wysokości |
| `sea` | głębokość i obrys morza albo `null` |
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
| `groups` | grupy ludzi: rodzaj, liczba, miejsce, rozkaz, wyzwalacz |
| `vehicles` | pojazdy w kolumnie (`offset`) albo na mapie (`at`) |
| `radio` | komunikaty i ich wyzwalacze |

Wyzwalacz `when` to `{ "time": 45 }`, czyli sekunda misji, albo `{ "route": 2392 }`, czyli metr drogi, do którego doszła eskorta. W misji z promem `when` przy cywilach mówi, kiedy ruszają na pokład.

## Nowy model

1. Rozpakuj paczkę w `assets-src`. Licencja musi pozwalać na użycie w grze.
2. Dodaj wpis w `src/config/assets.js`: plik, rozmiar w metrach, liczba trójkątów z bliska i z daleka, miejsce ciepła, jasność.
3. Uruchom `npm run assets`.
4. Dodaj nazwę do `model` w `src/locales/editor.pl.json` i `editor.en.json`.

Budynek, który ma się zawalać, potrzebuje też wytrzymałości w `src/config/destruction.js`.

## Nowy pojazd

1. Dodaj model jak wyżej.
2. Dodaj wpis w `src/config/vehicles.js`: model, strona, wytrzymałość, prędkość i ewentualnie broń.
3. Dodaj nazwę do `vehicle` w obu plikach edytora.

Pojazd z bronią sam szuka celów i zmienia pozycje. Pojazd bez broni jedzie w kolumnie albo stoi. Z `afloat: true` pływa.

## Nowy cel misji

1. Dodaj liczby startowe w `src/config/goals.js`.
2. Dodaj logikę w `src/missions/goals.js`: liczniki `status`, `update()` i `outcome()` z powodem wyniku.
3. Dodaj warunki sensownej misji w `src/editor/validate.js`.
4. Dodaj teksty liczników i powodów w `pl.json` i `en.json`, a nazwy celu i liczb w plikach edytora.

## Nowe zachowanie oddziału

Rozkaz to jedna funkcja w obiekcie `orders` w `src/units/squads.js`. Jeśli ma być dostępny w misjach, dodaj go też do `startOrders` w `src/config/tactics.js` i nazwij w plikach edytora. Liczby trzymaj w `tactics.js`.

## Teksty i języki

Klucze są te same w obu językach, `npm run check` pilnuje kompletu. Nowy język wymaga pliku w `src/locales`, wpisu w `src/core/i18n.js` i `src/editor/texts.js` oraz dodania do `choices.language` w `src/core/settings.js`.

## Trudność

Najmocniej działają: liczba wrogów i wyzwalacze w pliku misji, celność w `people.js` i progi odwrotu w `tactics.js`. Dobry punkt odniesienia: bez strzelania misja jest przegrana, a gracz wolny i niedokładny nadal ma szansę ją wygrać.
