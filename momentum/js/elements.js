/* Elements used by the chemistry topics: Z, symbol, name, average atomic mass (g/mol, rounded as on a classroom table) and common isotopes (mass numbers). */
(function (root) {
  const MO = root.MO = root.MO || {};
  const rows = `1 H Hydrogen 1.008 1,2|2 He Helium 4.003 3,4|3 Li Lithium 6.94 6,7|4 Be Beryllium 9.012 9|5 B Boron 10.81 10,11|6 C Carbon 12.01 12,13,14|7 N Nitrogen 14.01 14,15|8 O Oxygen 16.00 16,17,18|9 F Fluorine 19.00 19|10 Ne Neon 20.18 20,21,22|11 Na Sodium 22.99 23|12 Mg Magnesium 24.31 24,25,26|13 Al Aluminum 26.98 27|14 Si Silicon 28.09 28,29,30|15 P Phosphorus 30.97 31|16 S Sulfur 32.06 32,33,34|17 Cl Chlorine 35.45 35,37|18 Ar Argon 39.95 36,38,40|19 K Potassium 39.10 39,41|20 Ca Calcium 40.08 40,42,44|21 Sc Scandium 44.96 45|22 Ti Titanium 47.87 46,47,48,49|23 V Vanadium 50.94 51|24 Cr Chromium 52.00 50,52,53|25 Mn Manganese 54.94 55|26 Fe Iron 55.85 54,56,57|27 Co Cobalt 58.93 59|28 Ni Nickel 58.69 58,60,62|29 Cu Copper 63.55 63,65|30 Zn Zinc 65.38 64,66,68|31 Ga Gallium 69.72 69,71|32 Ge Germanium 72.63 70,72,74|33 As Arsenic 74.92 75|34 Se Selenium 78.97 78,80|35 Br Bromine 79.90 79,81|36 Kr Krypton 83.80 84,86|37 Rb Rubidium 85.47 85|38 Sr Strontium 87.62 86,88|47 Ag Silver 107.87 107,109|50 Sn Tin 118.71 118,120|53 I Iodine 126.90 127|55 Cs Cesium 132.91 133|56 Ba Barium 137.33 137,138|79 Au Gold 196.97 197|80 Hg Mercury 200.59 200,202|82 Pb Lead 207.2 206,207,208|92 U Uranium 238.03 235,238`;
  MO.el = {}; MO.elements = rows.split('|').map(r => {
    const [z, s, name, m, iso] = r.split(' ');
    return (MO.el[s] = { z: +z, s, name, m: +m, iso: iso.split(',').map(Number) });
  });
  MO.byZ = z => MO.elements.find(e => e.z === z);
})(typeof window !== 'undefined' ? window : globalThis);
