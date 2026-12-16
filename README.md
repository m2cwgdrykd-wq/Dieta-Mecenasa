# DIETA MECENASA

> *Twoja dieta. Twoje zasady. Twoja kontrola.*

Osobista aplikacja mobilna (Android i iPhone) do kontroli kalorii i makroskładników, tworzenia własnych posiłków, planowania jadłospisu i automatycznej listy zakupów. Działa w pełni lokalnie (SQLite), bez zakładania konta.

<p align="center"><img src="assets/logo-512.png" width="140" alt="Logo Dieta Mecenasa"></p>

---

## Spis treści

1. [Funkcje](#funkcje)
2. [Szybki start – na komputerze lub telefonie](#szybki-start)
3. [Instalacja na telefonie na stałe (Android / iPhone)](#instalacja-na-stałe)
4. [Budowanie wersji Android i iOS](#budowanie)
5. [Architektura](#architektura)
6. [Baza danych](#baza-danych)
7. [Dokładność obliczeń](#dokładność-obliczeń)
8. [Open Food Facts i skaner kodów](#open-food-facts)
9. [Testy](#testy)
10. [Rozbudowa w przyszłości (konto, synchronizacja, chmura)](#rozbudowa)

---

## Funkcje

| Zakładka | Co zawiera |
|---|---|
| **DZISIAJ** | Bilans dnia: cel, spożyte i pozostałe kcal (animowany pierścień), białko/tłuszcze/węglowodany z paskami postępu, % realizacji celu. Szybkie przyciski: *Dodaj posiłek*, *Dodaj produkt*, *Nowy przepis*, *Planowanie*, *Zakupy*. Posiłki pogrupowane wg pór dnia, zaplanowane posiłki do odhaczenia jednym kliknięciem („Zjedzone”). Nawigacja po dniach i edycja dowolnego dnia wstecz. |
| **POSIŁKI** | Prywatna biblioteka przepisów i baza produktów. Tworzenie posiłku ze składników z automatycznym liczeniem kcal i makro, edycja gramatur na żywo, porcje, zdjęcia (aparat/galeria), ulubione, kategorie, wyszukiwanie (także po składniku), sortowanie, filtrowanie, duplikowanie, usuwanie, ręczna korekta wartości. Przycisk **+** przy posiłku = dodanie 1 porcji do dzisiejszego bilansu jednym dotknięciem. Baza ~90 produktów startowych, własne produkty, wyszukiwanie w Open Food Facts, skaner kodów kreskowych. |
| **PLAN** | Kalendarz tygodniowy: śniadanie, drugie śniadanie, obiad, podwieczorek, kolacja, przekąski. Bilans planowanego dnia vs cel. **Powtórz dzień** (na dowolne dni), **Kopiuj tydzień**, kopiowanie/przenoszenie pojedynczych posiłków, zapis dnia lub tygodnia jako jadłospisu do ponownego użycia, „Zjedzone” → do bilansu (bez podwójnego liczenia). |
| **ZAKUPY** | Lista generowana automatycznie z planu w wybranym zakresie dat. Ten sam produkt z wielu posiłków jest **sumowany**, uwzględnia porcje przepisów. **Mam już w domu** – zapasy odejmowane od listy. Grupowanie wg kategorii, odhaczanie, zmiana ilości, usuwanie/przywracanie, pozycje ręczne, udostępnianie (SMS, WhatsApp, e-mail…), „kupione → do zapasów”. Usunięcie posiłku z planu natychmiast aktualizuje listę. |
| **STATYSTYKI** | 7 / 30 / 90 dni: średnie kcal, białko, tłuszcze, węglowodany, realizacja celu, wykres dzienny z linią celu, najbardziej kaloryczne dni, najczęściej jedzone posiłki, wyniki tygodniowe (12 tyg.) i miesięczne (6 mies.). Kalendarz historii z kolorem realizacji celu – dotknięcie dnia otwiera go do edycji. |
| **Ustawienia** | Cele (kcal, B, T, W) z datą obowiązywania – zmiana celu nie zmienia oceny wcześniejszych dni. Motyw jasny / ciemny / systemowy. Kopia zapasowa (JSON) i przywracanie, eksport dziennika do CSV (Excel). |

---

## Szybki start

### Na komputerze (w przeglądarce)

Potrzebujesz [Node.js 20+](https://nodejs.org) (wersja LTS). W folderze projektu:

```bash
npm install          # jednorazowo
npm run komputer     # buduje aplikację i uruchamia ją pod adresem http://localhost:3000
```

Otwórz w przeglądarce (Chrome, Edge, Firefox, Safari) adres **http://localhost:3000**. Wygodnie jest zwęzić okno lub włączyć widok telefonu (F12 → ikona telefonu). Dane zapisują się w przeglądarce na tym komputerze. Zamknięcie terminala (Ctrl+C) zatrzymuje aplikację, dane zostają.

Na komputerze nie działa skaner kodów (brak aparatu) – kod możesz wpisać ręcznie. Dane z komputera przeniesiesz na telefon przez *Ustawienia → Utwórz kopię zapasową* i *Przywróć z kopii*.

### Na telefonie (Expo Go)

Najszybszy sposób, aby używać aplikacji na telefonie (bez kompilowania), to **Expo Go**. Wszystkie moduły aplikacji (SQLite, aparat, zdjęcia, udostępnianie) są dostępne w Expo Go.

**Na komputerze** (Windows / macOS / Linux) potrzebujesz [Node.js 20+](https://nodejs.org):

```bash
cd dieta-mecenasa
npm install
npx expo start
```

**Na telefonie:**

1. Zainstaluj **Expo Go** ze sklepu Google Play lub App Store (wersja zgodna z Expo SDK 58).
2. Telefon i komputer muszą być w tej samej sieci Wi-Fi (albo uruchom `npx expo start --tunnel`).
3. Android: zeskanuj kod QR z terminala w aplikacji Expo Go. iPhone: zeskanuj kod QR aparatem.

> Dane zapisane w Expo Go są przechowywane w Expo Go. Do codziennego używania zainstaluj aplikację na stałe (poniżej) – i rób kopie zapasowe w *Ustawieniach*.

---

## Instalacja na stałe

Budowanie odbywa się w chmurze Expo (**EAS Build**) – nie potrzebujesz Android Studio ani Xcode. Potrzebne jest darmowe konto na [expo.dev](https://expo.dev).

```bash
npm install -g eas-cli      # lub używaj: npx eas-cli@latest
eas login
eas init                    # jednorazowo – łączy projekt z Twoim kontem Expo
```

### Android (APK do zainstalowania bezpośrednio)

```bash
npm run build:apk           # = eas build -p android --profile preview
```

Po ok. 10–15 minutach dostaniesz link i kod QR do pliku **.apk**. Otwórz link na telefonie, pobierz plik i zainstaluj (Android zapyta o zgodę na instalację z nieznanego źródła – to normalne dla aplikacji spoza Sklepu Play).

### iPhone

Apple wymaga konta **Apple Developer Program** (99 USD/rok), aby zainstalować własną aplikację na stałe.

```bash
eas device:create           # zarejestruj swojego iPhone'a (jednorazowo)
eas build -p ios --profile preview     # instalacja „ad hoc” przez link/QR
```

albo przez TestFlight:

```bash
npm run build:ios           # = eas build -p ios --profile production
eas submit -p ios           # wysyłka do App Store Connect → TestFlight
```

Bez płatnego konta Apple używaj aplikacji przez **Expo Go** (patrz Szybki start).

### iPhone bez komputera i bez opłat – ikona na ekranie początkowym (Safari)

Wersja webowa działa jak zwykła aplikacja: pełny ekran, własna ikona, dane zapisane w telefonie.
Hosting jest darmowy (GitHub Pages), a publikacja dzieje się automatycznie (`.github/workflows/pages.yml`).

1. Wgraj projekt do **publicznego** repozytorium GitHub (np. `dieta-mecenasa`), gałąź `main`.
2. Pierwsze wgranie gałęzi `gh-pages` (robi to workflow) samo włącza GitHub Pages. Jeśli nie, ustaw **Settings → Pages → Source: Deploy from a branch → gh-pages**.
3. Po każdym pushu na `main` aplikacja jest budowana i publikowana pod
   `https://<twoja-nazwa>.github.io/<nazwa-repozytorium>/`.
4. Na iPhonie otwórz ten adres w **Safari** → przycisk **Udostępnij** → **Do ekranu początkowego** → **Dodaj**.

Lokalnie: `EXPO_BASE_URL=/dieta-mecenasa npm run build:pwa` (wynik w `dist/`).

Ważne:
- Dane (posiłki, plan, dziennik) są tylko w tym telefonie, w pamięci tej „aplikacji” z ekranu początkowego.
  Usunięcie ikony lub danych witryn w Safari je kasuje, więc regularnie rób **Kopię zapasową** (Ustawienia).
- Skaner kodów kreskowych działa tylko w wersji natywnej; w wersji Safari kod wpisujesz ręcznie,
  a wyszukiwanie w Open Food Facts działa normalnie.
- Wymagany iOS 17 lub nowszy (baza SQLite w przeglądarce korzysta z pamięci OPFS).
- Kod w publicznym repozytorium jest jawny; Twoje dane nigdy nie trafiają na serwer.

---

## Budowanie

| Cel | Polecenie |
|---|---|
| Android APK (do instalacji) | `eas build -p android --profile preview` |
| Android AAB (Sklep Google Play) | `eas build -p android --profile production` → `eas submit -p android` |
| iOS (ad hoc / urządzenia testowe) | `eas build -p ios --profile preview` |
| iOS (App Store / TestFlight) | `eas build -p ios --profile production` → `eas submit -p ios` |
| Lokalnie, bez chmury (wymaga Android Studio / Xcode) | `npx expo run:android` / `npx expo run:ios` |

Identyfikator aplikacji: `pl.dietamecenasa.app` (zmień w `app.json`, jeśli chcesz publikować pod własnym). Profile buildów są w `eas.json`. Katalogi `android/` i `ios/` są generowane automatycznie (Continuous Native Generation) – nie edytuj ich ręcznie, konfiguracja natywna jest w `app.json`.

---

## Architektura

```
src/
├── app/                    # ekrany (Expo Router – routing oparty na plikach)
│   ├── _layout.tsx         # SQLiteProvider, motyw, toast, stos nawigacji
│   ├── (tabs)/             # 5 zakładek: index (Dzisiaj), meals, plan, shopping, stats
│   ├── meal/[id].tsx       # edytor posiłku/przepisu
│   ├── product/[id].tsx    # edytor produktu
│   ├── add.tsx             # dodawanie do bilansu lub planu (posiłek / produkt / szybki wpis)
│   ├── scan.tsx            # skaner kodów kreskowych
│   ├── day/[date].tsx      # dowolny dzień z historii (edycja)
│   ├── history.tsx, templates.tsx, pantry.tsx, settings.tsx
├── domain/                 # czysta logika (bez React/bazy): obliczenia, daty, lista zakupów
├── db/                     # schemat, migracje, dane startowe, interfejs Db
├── repo/                   # repozytoria – jedyne miejsce z zapytaniami SQL
├── services/               # integracje zewnętrzne (Open Food Facts)
├── state/                  # useData/useMutate – automatyczne odświeżanie ekranów
├── components/             # UI: karty, arkusze, wykresy (SVG), kalendarz, logo
├── theme/                  # paleta (zieleń, grafit, złoto), motyw jasny/ciemny
└── utils/                  # formatowanie liczb, zdjęcia, animacje
tests/                      # testy logiki i scenariuszy na prawdziwej bazie SQLite
```

**Jak funkcje ze sobą współpracują:**

- Ekrany nigdy nie piszą SQL – wołają repozytoria przez `useMutate()`. Każda zmiana podbija globalną wersję danych, więc **wszystkie** ekrany (bilans, plan, zakupy, statystyki) odświeżają się automatycznie.
- **Dziennik** (co zjadłem) zapisuje *migawkę* wartości w chwili dodania – późniejsza edycja przepisu nie zmienia historii.
- **Plan** i **lista zakupów** są liczone *na żywo* z aktualnych przepisów – zmiana przepisu, gramatury lub usunięcie pozycji z planu od razu zmienia listę zakupów.
- Lista zakupów nie jest przechowywana – jest wyliczana z planu przy każdym otwarciu. Przechowywany jest tylko stan użytkownika (zaznaczenia, ukryte pozycje, ręczne ilości, zapasy, pozycje ręczne).
- „Zjedzone” z planu tworzy wpis w dzienniku z unikalnym powiązaniem (`plan_entry_id UNIQUE`) – baza fizycznie uniemożliwia podwójne naliczenie.

Technologie: **React Native 0.88 + Expo SDK 58 + TypeScript**, **Expo Router** (nawigacja), **expo-sqlite**, expo-camera (kody kreskowe), expo-image-picker, expo-file-system, expo-sharing, expo-document-picker, react-native-svg (wykresy i logo).

---

## Baza danych

SQLite (`dieta-mecenasa.db`), migracje wersjonowane przez `PRAGMA user_version` (`src/db/schema.ts`).

| Tabela | Zawartość |
|---|---|
| `products` | nazwa, marka, kategoria, kcal/B/T/W **na 100 g**, kod kreskowy, jednostka (np. 1 szt = 56 g), źródło (baza / własny / Open Food Facts), ulubiony, archiwum |
| `meals` | posiłek: nazwa, przepis, kategoria, liczba porcji, zdjęcie, ulubiony, opcjonalna ręczna korekta wartości porcji |
| `meal_ingredients` | składniki: produkt + gramatura |
| `diary_entries` | dziennik: data, pora, ilość, wartości jednostkowe i sumy (migawka), powiązanie z planem |
| `plan_entries` | jadłospis: data, pora, posiłek lub produkt, porcje/gramy |
| `goals` | cele z datą obowiązywania (`effective_from`) – historia celów |
| `templates`, `template_items` | zapisane dni i tygodnie |
| `pantry` | „Mam już w domu” |
| `shopping_state`, `shopping_manual` | zaznaczenia/korekty listy, pozycje ręczne |
| `settings` | motyw, zakres listy zakupów |

---

## Dokładność obliczeń

- Wartości przechowywane są jako liczby zmiennoprzecinkowe **bez zaokrągleń**; zaokrąglanie następuje wyłącznie przy wyświetlaniu (`src/utils/format.ts`).
- Produkt: `wartość = wartość_na_100g × gramy / 100` → 150 g produktu 200/20/10/5 = **300 kcal / 30 / 15 / 7,5 g** (sprawdzane testem).
- Przepis = suma wszystkich składników; porcja = przepis ÷ liczba porcji.
- Lista zakupów: `gramy składnika × (zaplanowane porcje ÷ porcje przepisu)`, sumowane po produkcie, minus zapasy.
- Cel dnia uznaje się za osiągnięty przy spożyciu w przedziale **±10%** celu kalorycznego.

---

## Open Food Facts

Integracja jest prawdziwa i nie wymaga klucza API – potrzebny jest tylko internet w telefonie.

- Skaner (EAN-13, EAN-8, UPC): kod → najpierw lokalna baza → potem `GET https://world.openfoodfacts.org/api/v2/product/{kod}.json`. Produkt z kompletnymi wartościami jest zapisywany w Twojej bazie (później działa offline). Gdy brak danych – otwiera się formularz z wpisanym kodem, by uzupełnić wartości z etykiety.
- Wyszukiwanie po nazwie: przycisk „Szukaj w Open Food Facts” w wyszukiwarce produktów.
- Wartości z OFF można zawsze poprawić ręcznie. Dane OFF: licencja ODbL.

---

## Testy

```bash
npm test          # 20 testów: obliczenia, daty, lista zakupów, scenariusze na prawdziwej bazie SQLite
npm run typecheck # TypeScript
npx expo lint     # ESLint
```

Testy integracyjne (`tests/scenario.test.ts`) uruchamiają **te same repozytoria co aplikacja** na prawdziwym SQLite (better-sqlite3) i odtwarzają główny scenariusz: przepis → biblioteka → bilans jednym kliknięciem → plan tygodnia (3× pizza, 2× spaghetti, 4× owsianka) → lista zakupów z sumowaniem → odjęcie zapasów → aktualizacja po usunięciu z planu. Sprawdzają też brak podwójnego liczenia, historię celów, kopię zapasową i mapowanie odpowiedzi Open Food Facts.

---

## Rozbudowa

Architektura jest przygotowana na:

- **Konto i synchronizację** – repozytoria korzystają z interfejsu `Db` (`src/db/types.ts`), a nie bezpośrednio z expo-sqlite. Każda tabela ma `created_at`/`updated_at`, co pozwala dodać synchronizację „ostatni zapis wygrywa” (np. Supabase, Firebase, własne API) bez zmian w ekranach.
- **Kopię w chmurze** – format kopii (`src/repo/backup.ts`) jest wersjonowanym JSON-em; wystarczy wysłać go do wybranej usługi zamiast udostępniać plik.
- **Nowe funkcje** – nowa tabela = nowa migracja na końcu listy `MIGRATIONS` w `src/db/schema.ts`; istniejące dane użytkownika są zachowane.
