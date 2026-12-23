# dsh-imaging-plugin

Polski | [中文](README.zh.md)

**Generowanie i edycja obrazów w DeepSeek Harness (DSH) przez QwenCloud Qwen Image 3.0.**

Twórz obrazy z opisu tekstowego oraz edytuj istniejące zdjęcia lub ilustracje bezpośrednio w rozmowie. Model wywołuje `imaging_generate` albo `imaging_edit`; wyniki są zapisywane lokalnie, trafiają do lokalnej historii i są wyświetlane w czacie jako obrazy. Możesz też przeglądać je, ponownie uruchamiać i edytować w galerii **Obrazy** w panelu bocznym.

Niezależny plugin społecznościowy. Nie jest oficjalnym projektem DeepSeek ani QwenCloud.

## Co robi

- **Generowanie z rozmowy** — `imaging_generate` tworzy obraz z opisu tekstowego, gdy poprosisz o ilustrację, rysunek albo grafikę.
- **Edycja obrazów** — `imaging_edit` zmienia istniejący obraz zgodnie z instrukcją. Przyjmuje od 1 do 3 obrazów wejściowych: lokalne pliki lub publiczne adresy URL.
- **Pięć narzędzi** — `imaging_generate`, `imaging_edit`, `imaging_history`, `imaging_status` i `imaging_models`. Historia, status i lista modeli nie generują obrazów i nie zużywają kredytów QwenCloud.
- **Dwa modele** — `qwen-image-3.0` (domyślny, standardowy) i `qwen-image-3.0-pro` (wyższa jakość i wyższy koszt).
- **Lokalny zapis i podgląd** — oryginalne bajty trafiają do `$DSH_HOME/imaging`, a znormalizowana kopia wraca jako załącznik obrazu DSH i jest widoczna w rozmowie.
- **Historia** — udane generowania i edycje są dopisywane do `$DSH_HOME/imaging/manifest.jsonl`; `imaging_history` zwraca najnowsze wpisy bez wywoływania API.
- **Galeria w panelu bocznym** — pozycja **Obrazy** otwiera najnowsze 20 wpisów historii z podglądem, promptem i metadanymi. Z karty można skopiować prompt, uruchomić operację ponownie albo zlecić edycję pierwszego obrazu z wpisu.
- **Ustawienia w Plugins** — na stronie pakietu `dsh-imaging-plugin` dostępny jest formularz zmiany endpointu, modelu domyślnego, referencji poświadczenia, katalogu wyników, limitu czasu i liczby ponowień HTTP 429. Zapis korzysta z edytora konfiguracji DSH i przeładowuje plugin.
- **Sterowanie jakością** — `imaging_generate` obsługuje `promptExtendMode` (`direct`/`agent`) oraz `enableThinking`; oba narzędzia przyjmują rozmiar, liczbę obrazów, prompt negatywny, ziarno i znak wodny.
- **Poświadczenia DSH** — klucz jest pobierany przy każdym wywołaniu z magazynu poświadczeń jako `QWENCLOUD_API_KEY`; nazwę referencji można zmienić w konfiguracji. Klucz nigdy nie jest zwracany w wyniku narzędzia ani zapisywany w historii albo konfiguracji.
- **Odporność na błędy** — limit HTTP 429 jest ponawiany z ograniczoną liczbą prób. Błędy 5xx i limity czasu nie są ponawiane automatycznie, żeby nie ryzykować podwójnego rozliczenia. Błąd zapisu pliku lub załącznika nie odbiera dostępu do drugiej kopii wyniku.
- **Bez zależności npm** — Host korzysta wyłącznie z wbudowanych modułów Node.js, a klient z React dostarczanego przez DSH; nie ma etapu budowania.
- **Trzy języki interfejsu** — angielski, polski i chiński. Jeśli katalog DSH nie zawiera jeszcze polskiego, plugin rejestruje język `pl` z fallbackiem do angielskiego.

Domyślny endpoint to `https://eu-central-1.maas.qwencloudapi.com/compatible-mode/v1/images/generations` (Frankfurt). Model Qwen Image 3.0 jest dostępny w przestrzeni roboczej QwenCloud z zakresem wdrożenia **Global**; nie jest oferowany w zakresie wyłącznie unijnym (EU).

## Wymagania

- DeepSeek Harness `^0.3.0-rc.5` (przygotowano i sprawdzono w wersji `0.3.0-rc.5`).
- Node.js 20 lub nowszy.
- Płatny klucz API QwenCloud utworzony w regionie Frankfurt (`eu-central-1`).
- Przestrzeń robocza QwenCloud w regionie Frankfurt z zakresem wdrożenia **Global**.
- Dla domyślnej konfiguracji: poświadczenie zapisane w DSH pod referencją `QWENCLOUD_API_KEY`.

## Instalacja

### Z GitHuba

Aby śledzić konkretny commit lub fork, zainstaluj specyfikację Git z pełnym hashem commita:

```text
git+https://github.com/rzakbrodalko/dsh-imaging-plugin.git#<pełny 40-znakowy commit>
```

Użyj pełnego commita, a nie gałęzi ani tagu, aby DSH mógł aktualizować pakiet w przyszłości. Katalog repozytorium jest katalogiem pakietu. Na razie pakiet nie jest opublikowany w npm.

### Lokalnie podczas rozwoju

Zainstaluj checkout jako lokalny bundle przez **Plugins → Add plugin** albo użyj `plugin_manager` z bezwzględną ścieżką katalogu jako `target`:

```text
plugin_manager(action="install_bundle", target="C:\\Users\\rzakb\\Workspace\\dsh-imaging-plugin")
```

Instalacja linkowana czyta pliki na miejscu i działa w całym profilu DSH, także po ponownym uruchomieniu. Po zmianie kodu hosta przeładuj wiersz pluginu albo uruchom ponownie DSH.

## Konfiguracja

Pakiet ustawia domyślnie:

```yaml
- insert:
    - id: dsh-imaging
      name: 'dsh-imaging-plugin'
      config:
        baseURL: https://eu-central-1.maas.qwencloudapi.com/compatible-mode
        model: qwen-image-3.0
        apiKeyEnv: QWENCLOUD_API_KEY
        timeoutMs: 600000
        rateLimitRetries: 2
```

| Pole | Domyślnie | Znaczenie |
|---|---|---|
| `baseURL` | endpoint Frankfurt powyżej | Adres bazowy API zgodnego z OpenAI. Można podać z `/v1` lub bez; pełny adres `/v1/images/generations` też jest akceptowany. |
| `model` | `qwen-image-3.0` | Model domyślny: `qwen-image-3.0` albo `qwen-image-3.0-pro`. |
| `apiKeyEnv` | `QWENCLOUD_API_KEY` | Nazwa referencji poświadczenia w DSH. |
| `outputDir` | `$DSH_HOME/imaging` | Katalog zapisu oryginalnych obrazów. |
| `timeoutMs` | `600000` | Limit jednego żądania w ms, od 1000 do 3600000. |
| `rateLimitRetries` | `2` | Liczba ponowień wyłącznie po HTTP 429, od 0 do 5. |

Konfiguracja nie zawiera pola na dosłowny klucz API. Zmiana klucza w magazynie poświadczeń działa od następnego wywołania narzędzia, bez restartu. Jeśli provider QwenCloud używa innej nazwy referencji, ustaw ją w `apiKeyEnv`.

W wersji 0.3.0 otwórz **Plugins**, wybierz pakiet `dsh-imaging-plugin` i użyj formularza ustawień. Zmienia on endpoint, model domyślny, referencję poświadczenia, katalog wyników, limit czasu i limit ponowień HTTP 429. Zapis przechodzi przez edytor konfiguracji DSH i przeładowuje plugin. Klucza API nie wpisuje się w tym formularzu — pozostaje on w magazynie poświadczeń DSH, a formularz pokazuje wyłącznie, czy wskazana referencja jest dostępna.

Endpoint, model i pozostałe pola możesz też zmienić ręcznie, dodając w `$DSH_HOME/profiles/<profil>/cordis.patch.yml` wpis nadpisujący `id: dsh-imaging` z pełną konfiguracją — nadpisanie zastępuje całą konfigurację wiersza. Na przykład:

```yaml
- id: dsh-imaging
  name: dsh-imaging-plugin
  config:
    baseURL: https://eu-central-1.maas.qwencloudapi.com/compatible-mode
    model: qwen-image-3.0-pro
    apiKeyEnv: QWENCLOUD_API_KEY
    timeoutMs: 600000
    rateLimitRetries: 2
```

Nie wpisuj klucza API do pliku konfiguracji. Zmiana katalogu `outputDir` nie przenosi starszych plików ani wpisów historii.

## Użycie

### Generowanie

Poproś zwyczajnie w rozmowie:

```text
Wygeneruj obraz: mała piekarnia we Frankfurcie o wschodzie słońca, ciepłe światło w oknach, fotografia filmowa.
```

Model wywoła:

```text
imaging_generate({
  prompt: "mała piekarnia we Frankfurcie o wschodzie słońca, ciepłe światło w oknach, fotografia filmowa",
  model: "qwen-image-3.0-pro",
  size: "1024x1024",
  n: 1,
  negative: "rozmycie, znak wodny",
  promptExtend: true,
  promptExtendMode: "direct",
  enableThinking: true,
  seed: 7,
  watermark: false,
  name: "piekarnia"
})
```

`imaging_generate` przyjmuje:

- `prompt` — wymagany, niepusty opis obrazu;
- `model` — `qwen-image-3.0` lub `qwen-image-3.0-pro`;
- `size` — `WIDTHxHEIGHT` (separator `x` lub `*`) albo `auto`; domyślnie `1024x1024`, łączny obszar od 262 144 do 4 194 304 pikseli i proporcje od 1:8 do 8:1;
- `n` — liczba obrazów od 1 do 6, domyślnie 1;
- `negative` — opcjonalny prompt negatywny;
- `promptExtend` — czy usługa może przepisać prompt; domyślnie decyduje usługa;
- `promptExtendMode` — `direct` bezpośrednio przepisuje prompt, a `agent` używa agentowego wzbogacania promptu i dotyczy tylko generowania z tekstu;
- `enableThinking` — czy usługa może użyć trybu myślenia; działa tylko przy `promptExtend: true`;
- `seed` — opcjonalne ziarno od 0 do 2147483647;
- `watermark` — czy dodać znak wodny; domyślnie decyduje usługa;
- `name` — opcjonalny przedrostek nazwy pliku, sanitizowany.

### Edycja obrazu

Wskaż obraz i opisz zmianę, np.:

```text
Edytuj obraz obrazy/piekarnia.png: zmień dzień na noc, dodaj ciepłe światło w oknach, zachowaj kompozycję.
```

Model wywoła:

```text
imaging_edit({
  prompt: "zmień dzień na noc, dodaj ciepłe światło w oknach, zachowaj kompozycję",
  images: ["C:\\obrazy\\piekarnia.png"],
  model: "qwen-image-3.0",
  size: "1024x1024",
  n: 1,
  seed: 42,
  name: "nocna-piekarnia"
})
```

`imaging_edit` przyjmuje te same parametry co `imaging_generate`, z wyjątkiem `promptExtendMode` i `enableThinking`, oraz dodatkowo:

- `images` — tablica od 1 do 3 obrazów wejściowych; każdy może być ścieżką lokalną albo publicznym adresem `http(s)://`.

Ścieżki lokalne muszą wskazywać plik w jednym z dozwolonych katalogów:

- bieżący obszar roboczy sesji;
- skonfigurowany `outputDir`;
- `$DSH_HOME/imaging`;
- `$DSH_HOME/attachments`.

Obsługiwane są formaty JPEG, PNG, WEBP, GIF, BMP i TIFF, po maksymalnie 10 MiB na obraz. Ścieżki względne są rozwiązywane względem katalogu sesji. DSH normalizuje załączniki w rozmowie, ale plugin czyta wskazany plik źródłowy w niezmienionej postaci.

### Historia, status i modele

```text
imaging_history({ limit: 10 })
```

Zwraca najnowsze wpisy z `$DSH_HOME/imaging/manifest.jsonl`: rodzaj operacji, prompt, model, parametry, ścieżki obrazów, źródła edycji i informację, czy plik nadal istnieje. `limit` może wynosić od 1 do 50, domyślnie 10. Wpis historii nie zawiera klucza API ani obrazów w postaci base64.

Sprawdzenie backendu bez generowania obrazu:

```text
imaging_status
```

Wynik pokazuje endpoint, region, model, katalog zapisu, plik historii, limit czasu, liczbę ponowień po 429, limity obrazów oraz to, czy klucz jest dostępny (`keyReady`) i z jakiego rodzaju źródła pochodzi. Nie zawiera wartości klucza.

Lista modeli:

```text
imaging_models
```

### Galeria w panelu bocznym

W lewym pasku wybierz **Obrazy**. Galeria wczytuje najnowsze 20 wpisów z manifestu i bieżący status backendu; przycisk **Odśwież** pobiera je ponownie, a powrót okna DSH odświeża widok automatycznie.

Każda karta pokazuje podgląd pierwszego obrazu z wpisu (z licznikiem, jeśli wyników jest więcej), typ operacji, datę, model, rozmiar i prompt. Dostępne akcje:

- **Kopiuj prompt** — kopiuje prompt do schowka.
- **Wygeneruj ponownie** albo **Powtórz edycję** — uruchamia ponownie prompt i ustawienia wpisu. Zapisane ziarno nie jest przenoszone, więc powstaje nowa wariacja; wynik trafia do historii i galerii.
- **Edytuj ten obraz** — rozwija pole instrukcji i tworzy nowy wpis edycji na podstawie pierwszego obrazu z wpisu.

Akcje galerii wywołują API QwenCloud bezpośrednio przez Host, bez udziału modelu rozmowy. Każde udane uruchomienie jest płatne według cennika QwenCloud. Jeśli wpis zawiera referencję załącznika DSH, podgląd korzysta z mniejszej wersji utworzonej przez DSH; starsze wpisy ładują oryginalny plik. Wszystkie podglądy są pobierane przez chronioną uwierzytelnieniem trasę lokalną `/imaging-rpc/image`; pliki nie są udostępniane publicznie.

### Ustawienia w Plugins

Otwórz **Plugins** i stronę pakietu `dsh-imaging-plugin`. Formularz ustawień zapisuje konfigurację przez edytor DSH; po zapisie plugin jest przeładowywany, więc aktywne żądanie może zostać przerwane. Formularz nie przyjmuje sekretu — podajesz nazwę referencji, a dostępność poświadczenia jest tylko odczytywana z DSH.

## Zapis, prywatność i koszty

- Prompt, parametry żądania, klucz w nagłówku `Authorization` i lokalne obrazy wejściowe w formie `data:` URL są wysyłane wyłącznie do skonfigurowanego endpointu QwenCloud. Zmiana `baseURL` kieruje dane pod inny adres.
- Jeżeli podasz w `images` publiczny URL, QwenCloud pobierze ten zasób samodzielnie. Używaj tylko adresów, które mogą być ujawnione usłudze; nie podawaj prywatnych adresów wymagających autoryzacji.
- Oryginalne bajty obrazów wynikowych są zapisywane w katalogu `outputDir` z unikalną nazwą; pliki nie są automatycznie usuwane.
- Jeśli zapis pliku lokalnego się nie uda, obraz może nadal wrócić jako podgląd inline wraz z ostrzeżeniem o braku kopii lokalnej. Gdy zawiedzie także tworzenie załącznika, narzędzie zwraca błąd z przyczyną.
- DSH przechowuje dodatkowo znormalizowaną kopię jako załącznik w `$DSH_HOME/attachments`. Normalizacja może zmienić format lub wymiary kopii wyświetlanej w rozmowie.
- Manifest historii zawiera prompt, parametry, ścieżki lokalne lub URL-e źródeł edycji, ścieżki wyników, metryki użycia i ostrzeżenia. Nie zawiera klucza API ani danych base64. Plik może zawierać prywatne opisy i ścieżki — usuń jego wiersze, jeśli chcesz je skasować; nie usuwa to plików obrazów.
- Plugin nie wysyła telemetrii i nie kontaktuje się z innymi usługami poza skonfigurowanym API QwenCloud oraz pobraniem tymczasowego adresu obrazu wynikowego, jeśli usługa zwróci `url` zamiast `base64`.
- Każde udane żądanie `imaging_generate` lub `imaging_edit` — również uruchomione z galerii — jest rozliczane przez QwenCloud zgodnie z cennikiem wybranego modelu i regionu. `imaging_status`, `imaging_models`, `imaging_history` i samo wczytanie galerii nie wykonują płatnych żądań.
- Po HTTP 429 plugin może ponowić żądanie maksymalnie `rateLimitRetries` razy, respektując nagłówek `Retry-After` i ograniczając oczekiwanie do 30 sekund. Odpowiedzi 5xx i limity czasu nie są ponawiane automatycznie, ponieważ żądanie mogło już zostać przyjęte i rozliczone.

## Ograniczenia wersji 0.3.0

- Tylko żądania synchroniczne; nie ma trybu asynchronicznego QwenCloud.
- Galeria pokazuje najnowsze 20 wpisów i tylko pierwszy obraz każdego wpisu (z licznikiem pozostałych). Brak pełnoekranowego podglądu, porównywania i wyboru innego obrazu z wpisu do edycji.
- Wpisy historii utworzone przed wersją 0.3.0 nie mają referencji załącznika DSH, więc ich podgląd ładuje oryginalny plik zamiast mniejszej wersji.
- Brak narzędzia do czyszczenia historii z poziomu UI; wpisy można usuwać, edytując plik `manifest.jsonl`. Usunięcie wpisu nie usuwa plików obrazów.
- Panel ustawień nie zarządza kluczem API — zmienia tylko referencję poświadczenia. Po zapisie plugin jest przeładowywany.
- Brak automatycznych ponowień błędów 5xx i limitów czasu; ponawiany jest wyłącznie limit HTTP 429.
- Edycja jest oparta na promptcie; brak masek, lokalnego inpaintingu i osobnego trybu zachowania twarzy.
- Historia obejmuje tylko wywołania wykonane od wersji 0.2.0 (pierwszej wersji z manifestem); wcześniejsze obrazy nie są automatycznie importowane.
- Wejście edycji jest ograniczone do 1–3 obrazów po 10 MiB. Publiczne URL-e muszą być osiągalne dla QwenCloud.
- `imaging_status` sprawdza jedynie obecność poświadczenia; nie wykonuje płatnego żądania ani testu połączenia.
- `promptExtendMode` i `enableThinking` dotyczą wyłącznie `imaging_generate`.
- Techniczne komunikaty błędów zwracane przez Host lub API QwenCloud są wyświetlane po angielsku; etykiety interfejsu i komunikaty walidacji są tłumaczone.
- Obsługiwane są wyłącznie modele `qwen-image-3.0` i `qwen-image-3.0-pro`.

## Rozwiązywanie problemów

| Objaw | Co sprawdzić |
|---|---|
| `keyReady: false` | Czy w DSH zapisano klucz pod `QWENCLOUD_API_KEY`; jeśli provider używa innej referencji, ustaw ją w `apiKeyEnv`. |
| HTTP 400, 403 lub 404 / brak dostępu do modelu | Region Frankfurt, zakres wdrożenia **Global**, poprawna nazwa modelu i klucz utworzony w tym regionie. |
| HTTP 401 / nieprawidłowy lub wygasły klucz | `imaging_status` może nadal pokazywać `keyReady: true`, bo sprawdza tylko obecność poświadczenia. Zaktualizuj klucz w referencji `apiKeyEnv` (domyślnie `QWENCLOUD_API_KEY`) w DSH i ponów wywołanie. |
| `Local reference image is outside the allowed image directories` | Przenieś obraz do katalogu sesji, `outputDir`, `$DSH_HOME/imaging` albo `$DSH_HOME/attachments`. Nie używaj symlinku wskazującego poza te katalogi. |
| `Reference image exceeds the 10 MiB limit` lub błąd formatu | Zmniejsz plik do 10 MiB i użyj JPEG, PNG, WEBP, GIF, BMP lub TIFF. |
| Błąd `model must be one of...`, `n must be...` lub błędu `size` | Dozwolone wartości parametrów i limity obszaru oraz proporcji opisane wyżej. |
| Obraz jest w rozmowie, ale brak pliku lokalnego | Uprawnienia do zapisu, wolne miejsce i ścieżka `outputDir`; wynik zawiera ostrzeżenie z przyczyną. |
| Plik jest na dysku, ale brak podglądu w rozmowie | Czy usługa załączników jest dostępna (`inlinePreview` w `imaging_status`) i czy w wyniku nie ma ostrzeżenia o błędzie załącznika. |
| HTTP 429 nadal po ponowieniach | Zmniejsz liczbę równoległych wywołań lub zwiększ `rateLimitRetries`; plugin przestrzega `Retry-After` do 30 sekund. |
| HTTP 5xx lub limit czasu żądania | Zwiększ `timeoutMs` albo spróbuj ponownie ręcznie. Plugin nie ponawia takich żądań automatycznie. |
| Pusta historia po aktualizacji | `imaging_history` pokazuje wyłącznie operacje wykonane od 0.2.0; sprawdź też dostęp do pliku historii w `imaging_status`. |
| Brak panelu **Obrazy** lub sekcji ustawień na stronie Plugins | Sprawdź, czy pakiet 0.3.0 jest włączony w tym samym profilu i czy strona DSH została odświeżona po aktualizacji. |
| Nie udało się zapisać ustawień w formularzu | Przeczytaj komunikat formularza; `configEditable` w `imaging_status` musi być `true`. Możesz też nadpisać wpis ręcznie w profilowym `cordis.patch.yml`. |
| Brak podglądu w galerii mimo istniejącego pliku | Odśwież galerię i sprawdź, czy plik nadal istnieje pod ścieżką z manifestu; podglądy korzystają z chronionej trasy lokalnej DSH. |
| Brak narzędzi `imaging_*` w nowej sesji | Czy pakiet jest włączony w **Plugins** w tym samym profilu, czy wersja DSH spełnia wymaganie i czy preset udostępnia narzędzia. |

## Rozwój

Brak zależności npm i etapu budowania.

```bash
npm test
npm run check
```

Testy używają lokalnego serwera HTTP i nie wywołują płatnego API QwenCloud. Pokrywają generowanie, edycję, dozwolone źródła obrazów, manifest historii, ponowienia 429, odpowiedzi 5xx, częściowe błędy zapisu, akcje galerii, trasę RPC oraz ładowanie bundle'a klienta i kompletność słowników.

Struktura:

- `index.js` — wejście Host: pięć narzędzi, walidacja, obrazy referencyjne, wywołanie API, zapis plików i załączników, manifest historii, usługa akcji galerii oraz chroniona trasa RPC.
- `client.js` — gotowy bundle klienta: galeria **Obrazy**, formularz ustawień, ikona panelu; korzysta z React dostarczanego przez DSH.
- `cordis.patch.yml` — domyślny wiersz pluginu i konfiguracja.
- `test/smoke.mjs` — testy jednostkowe i integracyjne z lokalnym serwerem HTTP.
- `test/client.mjs` — test ładowania bundle'a klienta, rejestracji slotów i kompletności tłumaczeń.
- `locale/en.json`, `locale/pl.json`, `locale/zh.json` — metadane pluginu w UI.
- `icon.svg` — ikona pluginu.

## Chińska dokumentacja

Pełne chińskie README jest dostępne w [README.zh.md](README.zh.md).

## Licencja

MIT. Zobacz [LICENSE](LICENSE).
