# Sudoku

Suomenkielinen Sudoku-selainpeli. Neljä vaikeustasoa, kolmen virheen raja, ajastin, yötila sekä selaimeen tallentuva peli. Jokaisella luodulla pulmapohjalla on yksi ratkaisu. Peli noudattaa selaimen tummaa teemaa oletuksena, ja Yötila-painikkeen valinta muistetaan. Peli ei tarvitse palvelinta tuotannossa eikä lähetä pelitietoja verkkoon.

Aja `npm start` ja avaa http://127.0.0.1:3000. Tarkasta pelilogiikka komennolla `npm test` (Node.js 20+; ei asennettavia riippuvuuksia).

Julkaisuun sopii tavallinen staattinen palvelu, kuten Vercel. Älä määritä rakennuskomentoa tai erillistä tuotantohakemistoa.

## Vaikeustasot

- Helppo: ratkaisu löytyy täyttämällä ruutuja, joissa on vain yksi mahdollinen numero.
- Keskitaso: lisäksi tarvitaan havainto, että tietty numero mahtuu rivillä, sarakkeessa tai 3 × 3 -alueella vain yhteen ruutuun.
- Vaikea: tarvitaan myös lukittuja ehdokkaita tai paljaita pareja.
- Erittäin vaikea: yllä olevat keinot eivät yksin riitä. Ratkaisu on silti yksikäsitteinen.
