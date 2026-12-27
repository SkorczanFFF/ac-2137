# Mapa kodu

## Zasady

- **Jedno źródło prawdy.** Liczby są w `src/config`, mapy i misje w JSON, teksty w `src/locales`. Kod je czyta i nie powtarza.
- **Bez komentarzy.** Znaczenie niosą nazwy.
- **Najprostsze działające rozwiązanie.** Bez frameworka i bez warstw na zapas.
- **Symulacja osobno od rysowania.** `update(dt)` zmienia świat, `draw()` tylko go pokazuje.

## Droga od adresu do gry

1. `index.html` od razu pokazuje ekran ładowania, zanim pobierze się reszta.
2. `src/main.js` sprawdza, czy adres ma `?mission=`. Bez misji otwiera menu kampanii. Z misją pokazuje odprawę i dopiero wtedy pobiera grę.
3. `src/game.js` ładuje wszystko po kolei według listy `loadOrder`: teren, modele, fizyka, jednostki, kamera, dźwięk. Pierwsza klatka powstaje jeszcze za ekranem ładowania, żeby start się nie przycinał.
4. Po naciśnięciu START rusza pętla.

## Jedna klatka

```
simulate(dt)
  updateFlight     samolot krąży, celownik i kamera
  battle.update    strzały, smugi, fizyka, budynki, drzewa, pojazdy, ludzie, efekty
  rules.update     ofiary, radio, zagrożenia, ostrzeżenie celownika, cel misji, wynik
updateVisibility   co widać i w jakiej dokładności
battle.draw        wpisuje widoczne obiekty do buforów
thermal.render     scena do obrazu kamery, potem obraz na ekran
updateHud          napisy i przyciski, tylko to, co się zmieniło
```

## Katalogi w `src`

### `config`: liczby i dane

| Plik | Zawartość |
|---|---|
| `guns.js` | działa: szybkostrzelność, prędkość, rozrzut, siła wybuchu, obrażenia |
| `people.js` | budowa ciała, chód i bieg (`gait`), rodzaje ludzi, ich broń i tempo |
| `vehicles.js` | pojazdy, łodzie, prom, wybuch pojazdu i wraki |
| `tactics.js` | cała taktyka: odległości, czasy, progi odwrotu, opatrywanie, konwój, pickupy, łodzie |
| `destruction.js` | wytrzymałość i własności budynków, wybuchy zbiorników, gruz, kratery i ich stygnięcie, padanie drzew |
| `assets.js` | modele: plik źródłowy, rozmiar, liczba trójkątów, temperatura, jasność |
| `goals.js` | rodzaje celów misji i ich liczby startowe |
| `modes.js` | tryb zręcznościowy i realistyczny |
| `quality.js` | jakość niska i wysoka |
| `scene.js` | zakres temperatur, jasność błysków i ognia, słup dymu, kolejność warstw na ziemi, lot, radar, zoom |
| `sound.js` | przepisy na dźwięki i poziomy głośności |

### `core`: wspólne podstawy

| Plik | Rola |
|---|---|
| `state.js` | stan widoczny dla gracza: czas, celownik, działo, amunicja, kamera, wynik |
| `events.js` | `on` i `emit`, czyli zdarzenia między warstwami |
| `triggers.js` | warunki uruchamiania: czas misji, metr drogi |
| `radio.js` | komunikaty, tak by nie zagłuszały się nawzajem |
| `input.js`, `zoom.js` | mysz, klawiatura, dotyk, touchpad |
| `settings.js`, `profile.js`, `storage.js` | ustawienia gracza, wynikająca z nich jakość i tryb, zapis |
| `i18n.js` | `t('klucz')` zwraca tekst w wybranym języku |
| `local.js` | misja przekazana z edytora do gry |
| `random.js`, `group.js` | losowość z ziarna, grupowanie |

### `world`: miejsce akcji

| Plik | Rola |
|---|---|
| `terrain.js` | wysokości z danych mapy, pytania o wysokość, wodę i drogę |
| `paths.js`, `polygon.js` | drogi jako krzywe, wnętrze obrysu morza |
| `ground.js`, `surface.js` | siatki gruntu, dróg i morza oraz ich materiał |
| `library.js` | wczytuje `models.glb` i nadaje modelom temperaturę danej mapy |
| `objects.js` | stawia budynki i sadzi rośliny |
| `cover.js` | wyszukuje wolne osłony dla ludzi |
| `buildings.js`, `rubble.js`, `trees.js` | zniszczenia i pożary: budynek osiada w kurzu, potem zamienia się w gruz, a drzewa padają |
| `craters.js` | leje po pociskach: kształt, odsłonięta ziemia i ciepło, które stygnie |

### `units`: ludzie i pojazdy

| Plik | Rola |
|---|---|
| `roster.js` | tworzy ludzi i oddziały z danych misji |
| `squads.js` | dowodzenie: rozkazy całego oddziału |
| `soldiers.js` | zachowanie jednego żołnierza |
| `civilians.js` | cywile: spacer, ucieczka, schronienie, wejście do transportu |
| `movement.js` | chodzenie, omijanie przeszkód, postawa |
| `targets.js` | kto jest wrogiem, kogo widać, odległości |
| `people.js`, `pose.js` | trafienia, śmierć, rysowanie, układ ciała i kroki |
| `vehicles.js` | konwój, pickupy, uciekające ciężarówki, trafienia pojazdów |
| `boats.js`, `ferry.js` | pływanie, kurs łodzi, odjazd promu i ciężarówki ewakuacyjnej |

### Pozostałe

| Katalog | Rola |
|---|---|
| `combat` | `battle.js` składa całą walkę, obok strzały gracza, ogień ludzi, smugi, efekty i siła wybuchu |
| `physics` | świat Rapiera: ragdolle, wraki, gruz |
| `render` | `thermal.js` rysuje obie kamery, `scene.js` ustawia niebo i księżyc, `visibility.js` ukrywa to, czego nie widać, `flight.js` prowadzi samolot, `hash.js` daje szum shaderom |
| `missions` | dane misji, kolejność kampanii (`index.js`), cele (`goals.js`), wspólne zasady (`rules.js`), postęp gracza i stan każdej misji (`progress.js`) |
| `maps` | dane map |
| `ui` | menu kampanii z miniaturami map (`minimap.js`), odprawa (`loader.js`), HUD, pauza, wynik, ustawienia, przejścia między misjami a menu (`navigation.js`) |
| `audio` | synteza dźwięków, mikser, silniki samolotu |
| `editor` | edytor map i misji; `validate.js` pilnuje poprawności także w `npm run check` i przy zapisie |
| `locales` | teksty gry i edytora po polsku i angielsku |

Poza `src`: `tools/assets.mjs` składa modele, `tools/check.mjs` sprawdza mapy, misje, teksty i modele, `vite.config.js` dodaje serwerowi deweloperskiemu zapis z edytora.

## Zdarzenia

| Nazwa | Kiedy | Kto słucha |
|---|---|---|
| `fired`, `reloaded` | strzał i przeładowanie gracza | dźwięk |
| `shot`, `exploded`, `destroyed` | ogień na ziemi, wybuch, zniszczony pojazd | dźwięk |
| `radio` | komunikat | dźwięk |
| `finished` | koniec misji | ekran wyniku, dźwięk |
| `pause` | przycisk pauzy | ekran pauzy |
| `settings` | zmiana ustawień | język, głośność, edytor |
| `document`, `opened`, `session` | zmiany w edytorze | edytor |

## Jak myślą żołnierze

Oddział myśli co ułamek sekundy i wydaje rozkaz, a każdy żołnierz wykonuje go po swojemu: szuka osłony, kładzie się pod ogniem, strzela seriami.

| Rozkaz | Zachowanie |
|---|---|
| `escort` | marsz w szyku z podziałem na szpicę, środek i tył; po kontakcie osłony i skoki drużynami |
| `guard` | pilnuje miejsca, a z polami `sector` i `inner` broni kierunku i cofa się na drugą linię |
| `ambush` | leży w ukryciu przy drodze i otwiera ogień razem |
| `advance` | podchodzi klinem albo wzdłuż drogi i przechodzi do szturmu |
| `assault` | skoki pod osłoną i obejście z flanki |
| `withdraw` | odwrót drużynami po dużych stratach, czasem przegrupowanie i powrót |
| `scattered` | rozbity oddział ucieka |

Ogień przygniata: im bliżej padają pociski, tym gorzej człowiek strzela i tym dłużej leży. Swoi mogą zostać ranni. Wtedy kolega odciąga rannego za osłonę i dopiero tam opatruje. Domy zasłaniają strzał i widok, więc eskorta i obrona reagują dopiero na wroga, którego widzą. Gdy ranni są wszyscy, opatrują się sami, ale wolniej, a pod ogniem jeszcze wolniej.

Ludzie omijają przeszkody z `solid: true`. Przęsło mostu staje się przeszkodą dopiero po zniszczeniu, a zawalony dom przestaje nią być dla ludzi. Pickupy omijają także gruz.

## Jak jeżdżą pojazdy

- **Konwój** trzyma się eskorty, cofa się przy kontakcie i objeżdża wraki.
- **Uciekająca ciężarówka** jedzie swoją drogą do końca. Czeka za ciężarówką, którą ma przed sobą na tej samej drodze. Świeży wrak zatrzymuje ją na `convoy.clearing` sekund, potem go objeżdża.
- **Pickup i motorówka** jadą na najbliższy cel, choćby był na drugim końcu mapy, i co kilka sekund zmieniają pozycję w zasięgu strzału. Pickup z polem `road` trzyma się drogi, dopóki cel nie jest w zasięgu.

## Obraz z kamery

Scena powstaje w małym obrazie, w którym czerwień oznacza temperaturę, zieleń jasność, a niebieski gęstość dymu. Osobny shader zamienia go na termowizję albo telewizję nocną z szumem i poświatą. Dlatego obie kamery widzą te same dane, ale co innego z nich pokazują.

## Wydajność

- Obiekty jednego rodzaju rysują się razem (InstancedMesh).
- Kratery liczy shader z chwili trafienia, więc stygną bez pracy procesora. Małe i duże mają osobne pule, żeby seria 25 mm nie kasowała lejów po 105 mm.
- Teren jest podzielony na kafle, a rośliny i budynki na sektory. Poza kadrem nie są rysowane.
- Każdy model ma dwie dokładności, a wybór zależy od rozmiaru na ekranie.
- Jakość niska zmienia tylko wygląd. Zasady walki i liczba ludzi są te same.

## Podgląd w konsoli

W wersji deweloperskiej `window.game` daje dostęp do stanu i bitwy, a `game.simulate(1 / 30)` przesuwa misję o jedną klatkę. Tak można szybko sprawdzić przebieg misji bez grania. W wersji produkcyjnej tego nie ma.
