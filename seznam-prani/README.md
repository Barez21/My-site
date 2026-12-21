# Vánoční přání

Rodinný seznam vánočních přání. Malý Node server bez závislostí s vestavěnou SQLite databází.

## Nasazení v Coolify

1. Nahraj složku do Git repozitáře (GitHub, Gitea…).
2. V Coolify: **New Resource → Application → (tvůj repozitář)**, jako Build Pack zvol **Dockerfile**.
3. **Port:** `3000` (Ports Exposes).
4. **Persistent Storage:** přidej volume s cílovou cestou **`/data`**. Bez něj se data při každém nasazení smažou.
5. Nastav doménu. Coolify zařídí HTTPS certifikát sám.
6. Deploy. Otevři stránku a jako první založ rodinu: zakládající je správce.

Health check běží na `/healthz` (už je v Dockerfile).

## Data a zálohy

- Databáze: `/data/vanoce.db`
- Profilové fotky: `/data/photos/` (zmenšené na 320 × 320 px, desítky kB na fotku)
- Server dělá denně zálohu databáze do `/data/backups/` a nechává posledních 14 dní. Fotky leží na stejném volume, při záloze celého `/data` jsou v ní.
- Obnova: zastav aplikaci, přepiš `vanoce.db` vybranou zálohou a pusť ji znovu.

## Náhledy produktů z odkazů

Když někdo vloží odkaz z e-shopu, server si stránku stáhne a doplní obrázek, název a cenu (pokud je tam e-shop zveřejňuje).
Některé obchody automatické stahování blokují. Pak zůstane jen odkaz a název se dá dopsat ručně.
Kontejner proto potřebuje odchozí přístup na internet (v Coolify je výchozí).
Obrázky se ukládají do `/data/previews/`.

Z bezpečnostních důvodů server nikdy nestáhne nic z vnitřní sítě (localhost, 10.x, 192.168.x, metadata cloudu…).

## Vyzkoušení vzhledu

- Obloha se mění podle času: ráno, den, soumrak a noc. Náhled jiné denní doby: `?obloha=day` (nebo `morning`, `dusk`, `night`).
- Sáně se Ježíškem létají 24. a 25. prosince. Náhled kdykoli: `?sane=1`.
- Zvuky jsou ve výchozím stavu vypnuté, zapínají se ikonou zvonku v menu (pamatuje si to každé zařízení zvlášť).

## Bezpečnost

- PIN se ověřuje na serveru (hash scrypt). Po 5 špatných pokusech je přihlášení na 10 minut zablokované.
- Přihlášení drží HttpOnly cookie 180 dní. Změna PINu ve správě dotyčného odhlásí ze všech zařízení.
- Rezervace, poznámky a tajné nápady k vlastním přáním server obdarovanému vůbec nepošle, ani přes vývojářské nástroje.
- Stránka má `noindex` a `robots.txt`, aby ji nenašly vyhledávače.

## Lokálně

```
node --disable-warning=ExperimentalWarning server.js   # Node 22.13+
```
Data se pak ukládají do `./data`.

Proměnné prostředí: `PORT` (výchozí 3000), `DATA_DIR` (výchozí `./data`, v Dockeru `/data`).
