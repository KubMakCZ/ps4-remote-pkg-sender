# PS4 Remote PKG Sender v2

[English version](README.md)

Tento repozitář je fork projektu [PS4 Remote PKG Sender od Gkiokana](https://github.com/Gkiokan/ps4-remote-pkg-sender), který byl inspirován projektem od @irefuse a přepracoval původní projekt. Děkujeme původním autorům a přispěvatelům za jejich práci.

Cílem tohoto forku je zpříjemnit a zjednodušit používání aplikace a zvýšit její spolehlivost při vzdáleném odesílání souborů fPKG a homebrew PKG na PS4. Chceme pokračovat v práci na dosud nedokončených původních úkolech a hledat další možnosti vylepšení. Nezaškrtnuté položky a nápady níže jsou plány, nikoli hotové funkce.

Využívá Electron, Webpack, Vue, Express, Axios, Element-UI a Node. Jde o multiplatformní aplikaci s grafickým rozhraním pro macOS, Linux a Windows.

![Hlavní okno aplikace PS4 Package Sender ve Windows](screenshot.jpg)

- [Úplný přehled změn](Changelog.md)
- [Průvodce řešením problémů](Troubleshoot.md)

## Pokrok v tomto forku

- Aktualizovali jsme závislosti sestavení, ověřili sestavení s Node.js 22 a čistou instalaci a sestavení pro Windows s Node.js 26.
- Aktualizovali jsme Express v rámci verze 4 a přidali místní testy heartbeatu a stahování částí PKG.
- Aktualizovali jsme Axios na verzi 1 při zachování JSON formátu požadavků pro PS4 a doplnili místní testy odpovědí a chyb.
- Opravili jsme zachování podrobností o HTTP chybách požadavků na PS4, které se dříve mohly změnit na nesouvisející interní chybu.
- Přesunuli jsme přístup k úložišti Vuex do hlavního procesu Electronu, aby se při spuštění omezily souběžné zápisy do `vuex.json`.
- Přidali jsme místní testy výběru položky ve frontě, dokončení a chyb požadavku na instalaci. Nedokončený přenos se již neoznačí za hotový jen kvůli nulovému zbývajícímu času nebo zaokrouhlení na 100 %; neplatný průběh se zaznamená do protokolu.
- Položky fronty a nainstalované soubory se rozlišují podle cesty nebo URL, nikoli pouze podle názvu.
- Vestavěný server přiděluje místním souborům stabilní rozdílné adresy podle jejich cesty, a to i při stejném názvu. Položky fronty používají aktuální adresu serveru.
- **Před aktualizací:** dokonči běžící přenosy. Staré adresy vestavěného serveru jsou zablokované, aby nedošlo k odeslání nesprávného souboru. Uložené místní a přetažené položky fronty se aktualizují, jakmile jsou jejich soubory dostupné; ručně zadané odkazy je nutné nahradit. Úlohy spuštěné se starou adresou je nutné odstranit a soubor přidat znovu, nikoli je obnovit.
- Při jednom uživatelském testu na skutečné PS4 se hra nainstalovala a spustila bez předchozí chyby při startu aplikace; širší testování a další aktualizace závislostí zatím zbývají.

## Nové funkce ve verzi v2.*

Přepracovaná verze nabízí lepší grafické rozhraní a přehledněji uspořádané funkce:

- [x] Nastavení serveru a základní složky
- [x] Vlastní konfigurace serveru (vestavěný Express, Apache, nginx a další)
- [x] Ovládání serveru a jeho běh na pozadí
- [x] Zavření okna server nezastaví; server se zastaví při ukončení aplikace
- [x] Seznam souborů PKG dostupných na serveru
- [x] Odkaz ke stažení homebrew aplikace flatZ PS4 Remote Package Installer
- [x] Rozšířená nabídka a ikona v oznamovací oblasti
- [x] Samostatné okno serveru (protokoly, serverové trasy a ovládání)
- [x] Samostatné okno protokolů PS4 API
- [x] Zachytávání chyb při komunikaci s RPI na PS4
- [x] Vyhledávání souborů fPKG v základní složce včetně podsložek a jejich zpřístupnění serverem
- [x] Vyhledávání titulů mezi nalezenými soubory
- [x] Přidávání dostupných souborů do fronty a jejich instalace na PS4
- [x] Zobrazení změn stavu ze seznamu serveru také v centru zpracování
- [x] Nastavení časového limitu a intervalu aktualizace posuvníkem
- [x] Samostatný přehled změn a průvodce řešením problémů
- [x] Často kladené dotazy a řešení problémů
- [x] Konfigurace časového limitu a intervalu kontroly spojení
- [x] Podpora HB Store a přímé instalace souborů fPKG
- [x] Sledování fronty a spuštění dalšího souboru po dokončení předchozího
- [x] Posun na začátek stránky
- [x] Automatická kontrola nejnovější vydané verze
- [x] Hromadné přidávání do fronty

## Plány do budoucna (v2.10+)

- [x] Přetahování souborů a složek
- [x] Služba RPSV2 API pro dynamickou konfiguraci
- [x] Podpora PS5 (v2.10.4)
- [x] Podpora hromadných požadavků při sledování fronty pro PS5 (v2.10.4)
- [x] Čtení hlavičky SFO (rozpracováno pro v2.11+)
- [x] Náhledy obalů her (rozpracováno pro v2.11+)
- [x] Čtení CUSA z hexadecimálních hodnot souboru místo názvu (rozpracováno pro v2.11+)
- [x] Instalace přes RPI vestavěný v GoldHEN (rozpracováno pro v2.11+)
- [ ] Kontextová nabídka v centru zpracování
- [ ] Seskupování souborů PKG podle TitleID a typu (základní hra, aktualizace, DLC)
- [ ] Instalace všech souborů PKG ve skupině jedním kliknutím
- [ ] Překlady prostřednictvím RPSV2 API
- [ ] Automatické vyhledání PS4 v aktuální síti
- [ ] Automatická aktualizace aplikace
- [ ] Import a export konfigurace
- [ ] Zpřístupnění souborů serveru přes internet
- [ ] Zobrazení souborů hostitelů a uživatelů
- [ ] Uložení a výběr PS4 připojených přes místní síť, WLAN, WAN nebo internet
- [ ] Rozšíření pro Chrome
- [ ] Správce cheatů GoldHEN
- [ ] Integrovaný FTP klient

## Další nápady pro tento fork

Jde o návrhy k prověření, nikoli o hotové funkce:

- [ ] Před zahájením instalace zkontrolovat vybraný soubor, adresu konzole a dostupnost serveru.
- [ ] Zobrazovat srozumitelnější chyby připojení a instalace s praktickými doporučeními.
- [ ] Zpřehlednit průběh fronty, aktuální stav a neúspěšné položky.
- [ ] Prověřit možnosti bezpečného opakování a obnovení po přerušení přenosu nebo instalace.
- [ ] Zlepšit přístupnost a usnadnit nastavení novým uživatelům.
- [ ] Přidat automatizované testy serverových tras, zpracování fronty a běžných chybových stavů.
- [ ] Prověřit vystavení služeb do sítě a před povolením přístupu mimo místní síť poskytnout jasná bezpečnostní doporučení.

## Vývoj

Vývojové sestavení bylo ověřeno ve Windows s Node.js 22 a 26. Závislosti nainstaluješ a vývojové prostředí spustíš příkazy:

```bash
npm ci
npm run watch
```

Příkaz `npm test` místně ověří serverové trasy, chování fronty, úložiště a simulované požadavky na PS4. Příkaz `npm run webpack` aplikaci sestaví; `npm run build` vytvoří rozbalené sestavení ve složce `release/`.
Při instalaci rozšíření vývojářských nástrojů se může ve vývojové konzoli objevit chyba `Invalid header: Does not start with Cr24`.
Stávající integrace Sass také vypisuje upozornění na zastaralé postupy; její aktualizace vyžaduje pozdější přechod na novější nástroje sestavení.

## Návod

### Na PS4

1. Spusť HEN v1.8+ nebo nejnovější GoldHEN.
2. Spusť flatZ Remote Package Installer.

### Na počítači

1. Spusť PS4 Package Sender V2.
2. V části Config vyber síťové rozhraní (IP adresu). V případě potřeby vyber port serveru a nastavení použij nebo server restartuj.
3. Vyber základní složku, ve které jsou uložené soubory.
4. V části Server přidej soubory do fronty (Processing Center).
5. Spusť instalaci některého ze souborů.

## Řešení problémů

PS4 a počítač musí být ve stejné síti.

- Při problémech s připojením zkontroluj router nebo firewall.
- Pokud vyprší časový limit, ověř, že na PS4 běží RPI, IP adresa PS4 je správná a časový limit není příliš krátký.
- Při chybě nedostupné PlayStation zkontroluj RPI na PS4 a restartuj ho.
- Pokud se zobrazí bílá obrazovka, použij rozbalenou verzi aplikace.

Pokud narazíš na problém, nahlas ho. Další informace najdeš v [úplném průvodci řešením problémů](Troubleshoot.md).

## Poděkování

Děkujeme flatzovi, Specterovi, xvortexovi a všem původním vývojářům za jejich práci na scéně.

Děkujeme hlavním testerům CyB1K, mtnjustme, Masamune3210 a hypermist, Samu Danielovi za první podrobný návod pro Windows a macOS i celé komunitě za zpětnou vazbu.

Velké díky patří také autorově manželce za trpělivost během vývoje této aplikace.

## Podpora

Pokud chceš podpořit autora a jeho vývoj, můžeš tak učinit zde. Vývoj aplikace probíhá ve volném čase a vyžaduje mnoho úsilí.

[![Podpora na Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/M4M082WK8)

## Prohlášení

Tento nástroj je ukázkou schopností autora (Proof of Concept) a součástí vzdělávacího procesu.

Název PS4 a logo PS jsou ochrannými známkami příslušných vlastníků. Autor požádal společnost Sony o výslovný souhlas a uvádí, že do té doby uplatňuje pravidlo fair use. Případné právní problémy prosí nahlásit přímo jemu, aby mohl neprodleně jednat.

Vytvořeno s nadšením a láskou. :heart:
