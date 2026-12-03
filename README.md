# Sudoku

Suomenkielinen Sudoku-selainpeli. Kolme vaikeustasoa, vihjeet, ristiriitojen tarkistus sekä selaimeen tallentuva peli. Jokaisella luodulla pulmapohjalla on yksi ratkaisu. Vaikeustasot perustuvat annettujen numeroiden määrään. Peli ei tarvitse palvelinta tuotannossa eikä lähetä pelitietoja verkkoon.

Aja `npm start` ja avaa http://127.0.0.1:3000. Tarkasta pelilogiikka komennolla `npm test` (Node.js 20+; ei asennettavia riippuvuuksia).

Julkaisuun sopii tavallinen staattinen palvelu, kuten Vercel. Älä määritä rakennuskomentoa tai erillistä tuotantohakemistoa.