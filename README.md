# dsh-imaging-plugin

Polski | [中文](README.zh.md)

**Generowanie obrazów w DeepSeek Harness (DSH) przez QwenCloud Qwen Image 3.0.**

Twórz obrazy z opisu tekstowego bezpośrednio w rozmowie. Model wywołuje narzędzie `imaging_generate`; wynik jest zapisywany lokalnie i wyświetlany w czacie jako obraz.

Niezależny plugin społecznościowy. Nie jest oficjalnym projektem DeepSeek ani QwenCloud.

## Co robi

- **Generowanie z rozmowy** — model wywołuje `imaging_generate`, gdy poprosisz o obraz, ilustrację, rysunek albo grafikę.
- **Trzy narzędzia** — `imaging_generate`, `imaging_status` i `imaging_models`. Sprawdzenie backendu i lista modeli nie generują obrazów i nie zużywają kredytów QwenCloud.
- **Dwa modele** — `qwen-image-3.0` (domyślny, standardowy) i `qwen-image-3.0-pro` (wyższa jakość i wyższy koszt).
- **Zapis lokalny i podgląd** — oryginalne bajty trafiają do `$DSH_HOME/imaging`, a znormalizowana kopia wraca jako załącznik obrazu DSH i jest widoczna w rozmowie.
- **Poświadczenia DSH** — klucz jest pobierany przy każdym wywołaniu z magazynu poświadczeń jako `QWENCLOUD_API_KEY`; nazwę referencji można zmienić w konfiguracji. Klucz nigdy nie jest zwracany w wyniku narzędzia ani zapisywany w konfiguracji.
- **Obsługa częściowych błędów** — jeśli nie uda się zapisać pliku lokalnego albo utworzyć załącznika, plugin zwraca to, co udało się zachować, z ostrzeżeniem w treści wyniku.
- **Bez zależności runtime** — implementacja korzysta wyłącznie z wbudowanych modułów Node.js; nie ma etapu budowania.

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
```

| Pole | Domyślnie | Znaczenie |
|---|---|---|
| `baseURL` | endpoint Frankfurt powyżej | Adres bazowy API zgodnego z OpenAI. Można podać z `/v1` lub bez; pełny adres `/v1/images/generations` też jest akceptowany. |
| `model` | `qwen-image-3.0` | Model domyślny: `qwen-image-3.0` albo `qwen-image-3.0-pro`. |
| `apiKeyEnv` | `QWENCLOUD_API_KEY` | Nazwa referencji poświadczenia w DSH. |
| `outputDir` | `$DSH_HOME/imaging` | Katalog zapisu oryginalnych obrazów. |
| `timeoutMs` | `600000` | Limit jednego żądania w ms, od 1000 do 3600000. |

Konfiguracja nie zawiera pola na dosłowny klucz API. Zmiana klucza w magazynie poświadczeń działa od następnego wywołania narzędzia, bez restartu. Jeśli provider QwenCloud używa innej nazwy referencji, ustaw ją w `apiKeyEnv`.

Endpoint, model i pozostałe pola zmienisz, dodając w `$DSH_HOME/profiles/<profil>/cordis.patch.yml` wpis nadpisujący `id: dsh-imaging` z pełną konfiguracją — nadpisanie zastępuje całą konfigurację wiersza. Na przykład:

```yaml
- id: dsh-imaging
  name: dsh-imaging-plugin
  config:
    baseURL: https://eu-central-1.maas.qwencloudapi.com/compatible-mode
    model: qwen-image-3.0-pro
    apiKeyEnv: QWENCLOUD_API_KEY
    timeoutMs: 600000
```

Wersja 0.1.0 nie ma panelu konfiguracji w Plugin Managerze. Po zapisaniu zmian przeładuj plugin. Nie wpisuj klucza API do pliku konfiguracji.

## Użycie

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
  promptExtend: false,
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
- `seed` — opcjonalne ziarno od 0 do 2147483647;
- `watermark` — czy dodać znak wodny; domyślnie decyduje usługa;
- `name` — opcjonalny przedrostek nazwy pliku, sanitizowany.

Sprawdzenie backendu bez generowania obrazu:

```text
imaging_status
```

Wynik pokazuje endpoint, region, model, katalog zapisu, limit czasu oraz to, czy klucz jest dostępny (`keyReady`) i z jakiego rodzaju źródła pochodzi. Nie zawiera wartości klucza.

Lista modeli:

```text
imaging_models
```

## Zapis, prywatność i koszty

- Prompt, parametry żądania i klucz w nagłówku `Authorization` są wysyłane wyłącznie do skonfigurowanego endpointu QwenCloud. Zmiana `baseURL` kieruje dane pod inny adres.
- Oryginalne bajty obrazu są zapisywane w katalogu `outputDir` z unikalną nazwą; pliki nie są automatycznie usuwane.
- Jeśli zapis pliku lokalnego się nie uda, obraz może nadal wrócić jako podgląd inline wraz z ostrzeżeniem o braku kopii lokalnej. Gdy zawiedzie także tworzenie załącznika, narzędzie zwraca błąd z przyczyną.
- DSH przechowuje dodatkowo znormalizowaną kopię jako załącznik w `$DSH_HOME/attachments`. Normalizacja może zmienić format lub wymiary kopii wyświetlanej w rozmowie.
- Plugin nie wysyła telemetrii i nie kontaktuje się z innymi usługami poza skonfigurowanym API QwenCloud oraz pobraniem tymczasowego adresu obrazu, jeśli usługa zwróci `url` zamiast `base64`.
- Każde udane żądanie generowania jest rozliczane przez QwenCloud zgodnie z cennikiem wybranego modelu i regionu. `imaging_status` i `imaging_models` nie wykonują płatnych żądań.

## Ograniczenia wersji 0.1.0

- Tylko tekst na obraz. Edycja obrazu na podstawie pliku wejściowego nie jest jeszcze obsługiwana.
- Żądania synchroniczne; nie ma trybu asynchronicznego QwenCloud.
- Brak graficznego panelu ustawień w zakładce **Plugins** i brak przycisku w polu rozmowy; konfiguracja jest w wierszu pluginu.
- Brak automatycznych ponowień. Błąd HTTP, sieci, limitu czasu lub brak klucza jest zwracany jako błąd narzędzia.
- `imaging_status` sprawdza jedynie obecność poświadczenia; nie wykonuje płatnego żądania ani testu połączenia.
- Obsługiwane są wyłącznie modele `qwen-image-3.0` i `qwen-image-3.0-pro`.

## Rozwiązywanie problemów

| Objaw | Co sprawdzić |
|---|---|
| `keyReady: false` | Czy w DSH zapisano klucz pod `QWENCLOUD_API_KEY`; jeśli provider używa innej referencji, ustaw ją w `apiKeyEnv`. |
| HTTP 400, 403 lub 404 / brak dostępu do modelu | Region Frankfurt, zakres wdrożenia **Global**, poprawna nazwa modelu i klucz utworzony w tym regionie. |
| Błąd `model must be one of...`, `n must be...` lub błędu `size` | Dozwolone wartości parametrów i limity obszaru oraz proporcji opisane wyżej. |
| Obraz jest w rozmowie, ale brak pliku lokalnego | Uprawnienia do zapisu, wolne miejsce i ścieżka `outputDir`; wynik zawiera ostrzeżenie z przyczyną. |
| Plik jest na dysku, ale brak podglądu w rozmowie | Czy usługa załączników jest dostępna (`inlinePreview` w `imaging_status`) i czy w wyniku nie ma ostrzeżenia o błędzie załącznika. |
| Limit czasu żądania | Zwiększ `timeoutMs`; domyślne 600000 ms powinno wystarczyć dla pojedynczego obrazu. Plugin nie ponawia żądań automatycznie. |
| Brak narzędzi `imaging_*` w nowej sesji | Czy pakiet jest włączony w **Plugins** w tym samym profilu, czy wersja DSH spełnia wymaganie i czy preset udostępnia narzędzia. |

## Rozwój

Brak zależności i etapu budowania.

```bash
npm test
npm run check
```

Testy używają lokalnego serwera HTTP i nie wywołują płatnego API QwenCloud.

Struktura:

- `index.js` — wejście Host: narzędzia, walidacja, wywołanie API, zapis plików i załączników.
- `cordis.patch.yml` — domyślny wiersz pluginu i konfiguracja.
- `test/smoke.mjs` — testy jednostkowe i integracyjne z lokalnym serwerem HTTP.
- `locale/en.json`, `locale/pl.json` — metadane pluginu w UI.
- `icon.svg` — ikona pluginu.

## Chińska dokumentacja

Pełne chińskie README jest dostępne w [README.zh.md](README.zh.md).

## Licencja

MIT. Zobacz [LICENSE](LICENSE).
