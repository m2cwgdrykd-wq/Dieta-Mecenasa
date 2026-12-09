/**
 * Startowa baza produktów – typowe wartości na 100 g (wg tabel składu żywności
 * i etykiet popularnych produktów). Wszystkie wartości można edytować w aplikacji.
 * [nazwa, kategoria, kcal, białko, tłuszcz, węglowodany, jednostka?, gramy jednostki?]
 */
export type SeedProduct = [string, string, number, number, number, number, string?, number?];

export const SEED_PRODUCTS: SeedProduct[] = [
  // Mięso i ryby
  ['Pierś z kurczaka (surowa)', 'mieso', 98, 21.5, 1.3, 0, 'szt', 200],
  ['Udko z kurczaka bez skóry (surowe)', 'mieso', 120, 19.0, 5.0, 0],
  ['Filet z indyka (surowy)', 'mieso', 104, 22.5, 1.5, 0],
  ['Wołowina – ligawa (surowa)', 'mieso', 114, 21.0, 3.2, 0],
  ['Mięso mielone wołowe 10%', 'mieso', 176, 20.0, 10.0, 0],
  ['Schab wieprzowy (surowy)', 'mieso', 141, 21.0, 6.3, 0],
  ['Szynka gotowana', 'mieso', 108, 18.5, 3.0, 1.5, 'plaster', 15],
  ['Polędwica sopocka', 'mieso', 120, 19.0, 4.5, 1.0, 'plaster', 10],
  ['Boczek wędzony', 'mieso', 435, 13.0, 42.0, 0],
  ['Łosoś atlantycki (surowy)', 'mieso', 201, 20.0, 13.4, 0],
  ['Dorsz (filet, surowy)', 'mieso', 78, 17.7, 0.7, 0],
  ['Tuńczyk w sosie własnym', 'mieso', 103, 23.5, 1.0, 0, 'puszka', 130],
  ['Krewetki (surowe)', 'mieso', 85, 20.0, 0.5, 0],

  // Nabiał i jaja
  ['Jajko kurze', 'nabial', 139, 12.5, 9.7, 0.6, 'szt', 56],
  ['Mleko 2%', 'nabial', 51, 3.4, 2.0, 4.9, 'szklanka', 250],
  ['Mleko 3,2%', 'nabial', 61, 3.2, 3.2, 4.8, 'szklanka', 250],
  ['Jogurt naturalny 2%', 'nabial', 60, 4.3, 2.0, 6.2],
  ['Jogurt grecki 10%', 'nabial', 122, 3.6, 10.0, 4.0],
  ['Skyr naturalny', 'nabial', 63, 11.0, 0.2, 4.0],
  ['Serek wiejski', 'nabial', 97, 11.0, 5.0, 2.0],
  ['Twaróg półtłusty', 'nabial', 133, 18.7, 4.7, 3.7],
  ['Ser gouda', 'nabial', 356, 25.0, 27.5, 0.1, 'plaster', 15],
  ['Mozzarella', 'nabial', 245, 18.0, 18.5, 1.0, 'kulka', 125],
  ['Parmezan', 'nabial', 392, 35.0, 28.0, 0],
  ['Ser feta', 'nabial', 264, 14.0, 21.5, 1.5],
  ['Masło', 'nabial', 735, 0.7, 81.0, 0.7],
  ['Śmietana 18%', 'nabial', 186, 2.5, 18.0, 3.6],

  // Produkty zbożowe
  ['Płatki owsiane', 'zbozowe', 379, 13.2, 6.5, 67.7],
  ['Ryż biały (suchy)', 'zbozowe', 349, 6.7, 0.7, 78.9],
  ['Ryż brązowy (suchy)', 'zbozowe', 350, 7.5, 2.7, 76.0],
  ['Makaron pszenny (suchy)', 'zbozowe', 357, 12.5, 1.5, 72.0],
  ['Makaron pełnoziarnisty (suchy)', 'zbozowe', 348, 14.0, 2.5, 64.0],
  ['Kasza gryczana (sucha)', 'zbozowe', 336, 12.6, 3.1, 69.3],
  ['Kasza jaglana (sucha)', 'zbozowe', 346, 10.5, 2.9, 71.6],
  ['Kuskus (suchy)', 'zbozowe', 376, 12.8, 0.6, 77.4],
  ['Chleb żytni razowy', 'zbozowe', 225, 5.9, 1.8, 45.0, 'kromka', 35],
  ['Chleb pszenny', 'zbozowe', 247, 8.0, 1.5, 51.0, 'kromka', 30],
  ['Bułka grahamka', 'zbozowe', 255, 9.0, 3.0, 47.0, 'szt', 70],
  ['Tortilla pszenna', 'zbozowe', 310, 8.5, 7.5, 51.0, 'szt', 62],
  ['Ciasto na pizzę (surowe)', 'zbozowe', 250, 7.5, 3.5, 48.0],
  ['Mąka pszenna typ 450', 'zbozowe', 343, 10.0, 1.2, 71.0],

  // Warzywa
  ['Ziemniaki', 'warzywa', 77, 1.9, 0.1, 17.0],
  ['Bataty', 'warzywa', 86, 1.6, 0.1, 20.1],
  ['Pomidor', 'warzywa', 18, 0.9, 0.2, 3.9, 'szt', 150],
  ['Ogórek', 'warzywa', 15, 0.7, 0.1, 3.6, 'szt', 180],
  ['Papryka czerwona', 'warzywa', 31, 1.0, 0.3, 6.0, 'szt', 200],
  ['Cebula', 'warzywa', 40, 1.1, 0.1, 9.3, 'szt', 110],
  ['Czosnek', 'warzywa', 149, 6.4, 0.5, 33.0, 'ząbek', 5],
  ['Marchew', 'warzywa', 41, 0.9, 0.2, 9.6, 'szt', 80],
  ['Brokuł', 'warzywa', 34, 2.8, 0.4, 6.6],
  ['Szpinak', 'warzywa', 23, 2.9, 0.4, 3.6],
  ['Sałata', 'warzywa', 15, 1.4, 0.2, 2.9],
  ['Cukinia', 'warzywa', 17, 1.2, 0.3, 3.1],
  ['Pieczarki', 'warzywa', 22, 3.1, 0.3, 3.3],
  ['Awokado', 'warzywa', 160, 2.0, 14.7, 8.5, 'szt', 140],
  ['Kukurydza konserwowa', 'warzywa', 86, 3.2, 1.2, 15.0],
  ['Fasola czerwona konserwowa', 'warzywa', 100, 6.9, 0.5, 15.0],
  ['Ciecierzyca konserwowa', 'warzywa', 120, 7.0, 2.6, 16.0],

  // Owoce
  ['Banan', 'owoce', 89, 1.1, 0.3, 22.8, 'szt', 120],
  ['Jabłko', 'owoce', 52, 0.3, 0.2, 13.8, 'szt', 180],
  ['Truskawki', 'owoce', 32, 0.7, 0.3, 7.7],
  ['Borówki amerykańskie', 'owoce', 57, 0.7, 0.3, 14.5],
  ['Maliny', 'owoce', 52, 1.2, 0.7, 12.0],
  ['Pomarańcza', 'owoce', 47, 0.9, 0.1, 11.8, 'szt', 200],
  ['Kiwi', 'owoce', 61, 1.1, 0.5, 14.7, 'szt', 75],
  ['Cytryna', 'owoce', 29, 1.1, 0.3, 9.3, 'szt', 100],

  // Przyprawy i sosy
  ['Passata pomidorowa', 'przyprawy', 30, 1.3, 0.2, 5.5],
  ['Sos pomidorowy do pizzy', 'przyprawy', 45, 1.5, 0.8, 7.5],
  ['Koncentrat pomidorowy 30%', 'przyprawy', 97, 4.3, 0.5, 18.9],
  ['Ketchup', 'przyprawy', 101, 1.4, 0.2, 23.0],
  ['Majonez', 'przyprawy', 680, 1.3, 75.0, 1.5],
  ['Musztarda', 'przyprawy', 120, 6.0, 6.0, 9.0],
  ['Sos sojowy', 'przyprawy', 60, 8.0, 0.1, 6.0],
  ['Sól', 'przyprawy', 0, 0, 0, 0],
  ['Pieprz czarny mielony', 'przyprawy', 251, 10.4, 3.3, 64.0],
  ['Oliwa z oliwek', 'przyprawy', 884, 0, 100.0, 0, 'łyżka', 10],
  ['Olej rzepakowy', 'przyprawy', 884, 0, 100.0, 0, 'łyżka', 10],
  ['Miód', 'przyprawy', 324, 0.3, 0, 80.0, 'łyżeczka', 12],
  ['Cukier', 'przyprawy', 400, 0, 0, 100.0],

  // Pozostałe
  ['Masło orzechowe', 'pozostale', 600, 25.0, 50.0, 13.0],
  ['Orzechy włoskie', 'pozostale', 654, 15.2, 65.2, 13.7],
  ['Migdały', 'pozostale', 579, 21.2, 49.9, 21.6],
  ['Odżywka białkowa (WPC)', 'pozostale', 400, 75.0, 7.0, 9.0, 'miarka', 30],
  ['Gorzka czekolada 70%', 'pozostale', 580, 8.0, 42.0, 34.0],
  ['Hummus', 'pozostale', 270, 7.0, 21.0, 12.0],
  ['Tofu naturalne', 'pozostale', 120, 12.0, 7.0, 2.0],

  // Napoje
  ['Sok pomarańczowy 100%', 'napoje', 45, 0.7, 0.2, 10.4, 'szklanka', 250],
  ['Coca-Cola', 'napoje', 42, 0, 0, 10.6, 'puszka', 330],
  ['Kawa czarna', 'napoje', 2, 0.1, 0, 0, 'filiżanka', 200],
  ['Napój owsiany', 'napoje', 45, 1.0, 1.5, 6.6],
  ['Piwo jasne', 'napoje', 43, 0.5, 0, 3.6, 'butelka', 500],
];
