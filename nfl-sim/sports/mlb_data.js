// MLB real-world data: teams, staff, Opening Day 2026 rosters and top prospects.
// Rosters reflect the start of the 2026 season as best known (through early 2026). Ratings and many contract figures are estimates.
// Roster line: "Name|POS|age in 2026|OVR|2026 salary ($M, CBT value)|years left incl. 2026|tags|service years before 2026 (optional)"
// Tags shape the ratings. Hitters: P power, C contact, E eye, S speed, G glove, A arm. Pitchers: K stuff, L control, M movement, D durability.
// W two-way player. X starts on the injured list (about 6 weeks), Y long injury (about 4-5 months), R starts in the minors / on the IL.
// Prospect line: "Name|POS|age|OVR|POT"
(function (F) {
  'use strict';
  var D = F.MLB_DATA = {};
  // [abbr, city, name, league, division, color1, color2, market 1-3, manager, head of baseball ops, budget $M]
  D.teams = [
    ['BAL', 'Baltimore', 'Orioles', 'AL', 'East', '#DF4601', '#000000', 2, 'Craig Albernaz', 'Mike Elias', 180],
    ['BOS', 'Boston', 'Red Sox', 'AL', 'East', '#BD3039', '#0C2340', 3, 'Alex Cora', 'Craig Breslow', 245],
    ['NYY', 'New York', 'Yankees', 'AL', 'East', '#0C2340', '#C4CED4', 3, 'Aaron Boone', 'Brian Cashman', 310],
    ['TB', 'Tampa Bay', 'Rays', 'AL', 'East', '#092C5C', '#8FBCE6', 1, 'Kevin Cash', 'Erik Neander', 110],
    ['TOR', 'Toronto', 'Blue Jays', 'AL', 'East', '#134A8E', '#E8291C', 2, 'John Schneider', 'Ross Atkins', 275],
    ['CWS', 'Chicago', 'White Sox', 'AL', 'Central', '#27251F', '#C4CED4', 2, 'Will Venable', 'Chris Getz', 100],
    ['CLE', 'Cleveland', 'Guardians', 'AL', 'Central', '#0C2340', '#E31937', 1, 'Stephen Vogt', 'Chris Antonetti', 120],
    ['DET', 'Detroit', 'Tigers', 'AL', 'Central', '#0C2340', '#FA4616', 2, 'A.J. Hinch', 'Scott Harris', 190],
    ['KC', 'Kansas City', 'Royals', 'AL', 'Central', '#004687', '#BD9B60', 1, 'Matt Quatraro', 'J.J. Picollo', 145],
    ['MIN', 'Minnesota', 'Twins', 'AL', 'Central', '#002B5C', '#D31145', 1, 'Derek Shelton', 'Jeremy Zoll', 120],
    ['ATH', '', 'Athletics', 'AL', 'West', '#003831', '#EFB21E', 1, 'Mark Kotsay', 'David Forst', 105],
    ['HOU', 'Houston', 'Astros', 'AL', 'West', '#002D62', '#EB6E1F', 2, 'Joe Espada', 'Dana Brown', 235],
    ['LAA', 'Los Angeles', 'Angels', 'AL', 'West', '#BA0021', '#003263', 3, 'Kurt Suzuki', 'Perry Minasian', 200],
    ['SEA', 'Seattle', 'Mariners', 'AL', 'West', '#0C2C56', '#005C5C', 2, 'Dan Wilson', 'Jerry Dipoto', 180],
    ['TEX', 'Texas', 'Rangers', 'AL', 'West', '#003278', '#C0111F', 2, 'Skip Schumaker', 'Chris Young', 210],
    ['ATL', 'Atlanta', 'Braves', 'NL', 'East', '#CE1141', '#13274F', 2, 'Walt Weiss', 'Alex Anthopoulos', 230],
    ['MIA', 'Miami', 'Marlins', 'NL', 'East', '#00A3E0', '#EF3340', 1, 'Clayton McCullough', 'Peter Bendix', 90],
    ['NYM', 'New York', 'Mets', 'NL', 'East', '#002D72', '#FF5910', 3, 'Carlos Mendoza', 'David Stearns', 330],
    ['PHI', 'Philadelphia', 'Phillies', 'NL', 'East', '#E81828', '#002D72', 3, 'Rob Thomson', 'Dave Dombrowski', 290],
    ['WSH', 'Washington', 'Nationals', 'NL', 'East', '#AB0003', '#14225A', 2, 'Blake Butera', 'Paul Toboni', 115],
    ['CHC', 'Chicago', 'Cubs', 'NL', 'Central', '#0E3386', '#CC3433', 3, 'Craig Counsell', 'Jed Hoyer', 220],
    ['CIN', 'Cincinnati', 'Reds', 'NL', 'Central', '#C6011F', '#000000', 1, 'Terry Francona', 'Nick Krall', 130],
    ['MIL', 'Milwaukee', 'Brewers', 'NL', 'Central', '#12284B', '#FFC52F', 1, 'Pat Murphy', 'Matt Arnold', 140],
    ['PIT', 'Pittsburgh', 'Pirates', 'NL', 'Central', '#27251F', '#FDB827', 1, 'Don Kelly', 'Ben Cherington', 110],
    ['STL', 'St. Louis', 'Cardinals', 'NL', 'Central', '#C41E3A', '#0C2340', 2, 'Oliver Marmol', 'Chaim Bloom', 145],
    ['ARI', 'Arizona', 'Diamondbacks', 'NL', 'West', '#A71930', '#E3D4AD', 2, 'Torey Lovullo', 'Mike Hazen', 190],
    ['COL', 'Colorado', 'Rockies', 'NL', 'West', '#33006F', '#C4CED4', 1, 'Warren Schaeffer', 'Paul DePodesta', 120],
    ['LAD', 'Los Angeles', 'Dodgers', 'NL', 'West', '#005A9C', '#EF3E42', 3, 'Dave Roberts', 'Andrew Friedman', 350],
    ['SD', 'San Diego', 'Padres', 'NL', 'West', '#2F241D', '#FFC425', 2, 'Craig Stammen', 'A.J. Preller', 210],
    ['SF', 'San Francisco', 'Giants', 'NL', 'West', '#FD5A1E', '#27251F', 3, 'Tony Vitello', 'Buster Posey', 215]
  ];
  D.staffAge = {
    'Craig Albernaz': 43, 'Mike Elias': 43, 'Alex Cora': 50, 'Craig Breslow': 45, 'Aaron Boone': 53, 'Brian Cashman': 59, 'Kevin Cash': 48, 'Erik Neander': 43,
    'John Schneider': 46, 'Ross Atkins': 52, 'Will Venable': 43, 'Chris Getz': 42, 'Stephen Vogt': 41, 'Chris Antonetti': 51, 'A.J. Hinch': 51, 'Scott Harris': 39,
    'Matt Quatraro': 52, 'J.J. Picollo': 55, 'Derek Shelton': 55, 'Jeremy Zoll': 38, 'Mark Kotsay': 50, 'David Forst': 49, 'Joe Espada': 50, 'Dana Brown': 58,
    'Kurt Suzuki': 42, 'Perry Minasian': 46, 'Dan Wilson': 57, 'Jerry Dipoto': 57, 'Skip Schumaker': 46, 'Chris Young': 46, 'Walt Weiss': 62, 'Alex Anthopoulos': 49,
    'Clayton McCullough': 46, 'Peter Bendix': 40, 'Carlos Mendoza': 46, 'David Stearns': 41, 'Rob Thomson': 62, 'Dave Dombrowski': 70, 'Blake Butera': 33, 'Paul Toboni': 35,
    'Craig Counsell': 55, 'Jed Hoyer': 52, 'Terry Francona': 67, 'Nick Krall': 48, 'Pat Murphy': 67, 'Matt Arnold': 47, 'Don Kelly': 46, 'Ben Cherington': 52,
    'Oliver Marmol': 39, 'Chaim Bloom': 43, 'Torey Lovullo': 60, 'Mike Hazen': 50, 'Warren Schaeffer': 41, 'Paul DePodesta': 53, 'Dave Roberts': 54, 'Andrew Friedman': 49,
    'Craig Stammen': 42, 'A.J. Preller': 49, 'Tony Vitello': 47, 'Buster Posey': 39
  };
  // Natural interleague rivals (four games a year)
  D.rivals = [['NYY', 'NYM'], ['CWS', 'CHC'], ['LAA', 'LAD'], ['ATH', 'SF'], ['BAL', 'WSH'], ['BOS', 'ATL'], ['TB', 'MIA'], ['TOR', 'PHI'], ['CLE', 'CIN'], ['DET', 'PIT'],
    ['KC', 'STL'], ['MIN', 'MIL'], ['HOU', 'COL'], ['SEA', 'SD'], ['TEX', 'ARI']];
  D.rosters = {
    BAL: [
      "Gunnar Henderson|SS|25|89|8.5|1|PSG|3", "Adley Rutschman|C|28|80|13.75|1|E|4", "Pete Alonso|1B|31|85|31|5|P", "Jackson Holliday|2B|22|76|0.8|1|ES|2",
      "Jordan Westburg|3B|27|79|0.8|1|P|3", "Colton Cowser|LF|26|74|0.8|1|PE|2", "Taylor Ward|LF|32|80|13|1|P", "Samuel Basallo|C|21|78|8|8|P",
      "Tyler O'Neill|RF|31|73|16.5|2|P", "Coby Mayo|1B|24|74|0.8|1|P|1", "Dylan Beavers|RF|24|74|0.8|1|E|1", "Jeremiah Jackson|2B|26|71|0.8|1||1",
      "Ryan Mountcastle|1B|29|73|6.8|1|P",
      "Trevor Rogers|SP|28|84|6.5|1|L|5", "Kyle Bradish|SP|29|83|2.5|1|K|4", "Shane Baz|SP|27|80|3.8|1|K|4", "Dean Kremer|SP|30|77|5.6|1||5",
      "Zach Eflin|SP|32|76|10|1|L", "Chris Bassitt|SP|37|78|18.5|1|M", "Tyler Wells|SP|31|77|3.5|1|L|5", "Ryan Helsley|RP|31|84|14|2|K",
      "Felix Bautista|RP|31|86|3.6|1|KYR|5", "Yennier Cano|RP|32|76|2.7|1|M|4", "Keegan Akin|RP|31|76|2.5|1|K|5", "Andrew Kittredge|RP|36|78|9|1|M",
      "Cade Povich|SP|26|71|0.8|1||2"
    ],
    BOS: [
      "Roman Anthony|LF|22|86|16.4|8|EP", "Jarren Duran|LF|29|83|7.7|1|SA|4", "Wilyer Abreu|RF|27|80|0.8|1|PA|2", "Ceddanne Rafaela|CF|25|79|6.25|7|GS",
      "Trevor Story|SS|33|79|22.5|3|P", "Marcelo Mayer|3B|23|75|0.8|1|G|1", "Willson Contreras|1B|34|80|18|2|P", "Carlos Narvaez|C|27|76|0.8|1|AG|1",
      "Masataka Yoshida|DH|32|74|18|2|C", "Romy Gonzalez|1B|29|74|1.6|1|P|3", "Kristian Campbell|2B|23|72|5|8|C", "Caleb Durbin|3B|26|77|0.8|1|CG|1",
      "Connor Wong|C|29|68|1.4|1||4", "Triston Casas|1B|26|76|1.6|1|PEYR|4",
      "Garrett Crochet|SP|27|93|28.5|6|KD", "Sonny Gray|SP|36|83|25|1|KL", "Ranger Suarez|SP|31|84|26|5|LM", "Brayan Bello|SP|27|79|9.2|5|M",
      "Johan Oviedo|SP|28|76|1.2|1|K|4", "Connelly Early|SP|24|76|0.8|1|L|1", "Payton Tolle|SP|23|74|0.8|1|K|1", "Kutter Crawford|SP|30|76|3|1|XR|4",
      "Tanner Houck|SP|30|78|3.95|2|YR", "Aroldis Chapman|RP|38|86|13.3|2|K", "Garrett Whitlock|RP|30|82|6.25|2|M", "Justin Slaten|RP|28|77|0.8|1|K|2",
      "Greg Weissert|RP|31|75|0.8|1|M|2", "Jordan Hicks|RP|29|74|11|3|K", "Brennan Bernardino|RP|34|73|1.1|1||3"
    ],
    NYY: [
      "Aaron Judge|RF|34|97|40|7|PE", "Cody Bellinger|CF|30|83|32.5|5|G", "Giancarlo Stanton|DH|36|79|25|2|P", "Jazz Chisholm Jr.|2B|28|84|10.2|1|PS",
      "Anthony Volpe|SS|25|74|3.4|1|SGX|3", "Trent Grisham|LF|29|78|22|1|EG", "Ben Rice|1B|27|80|0.8|1|PE|2", "Austin Wells|C|26|76|0.8|1|P|2",
      "Ryan McMahon|3B|31|75|16|2|G", "Jose Caballero|SS|29|72|1.8|1|SG|3", "Paul Goldschmidt|1B|38|73|4|1|C", "Jasson Dominguez|LF|23|73|0.8|1|S|2",
      "J.C. Escarra|C|31|67|0.8|1||1",
      "Max Fried|SP|32|89|27.3|7|MLD", "Carlos Rodon|SP|33|84|27|3|KX", "Gerrit Cole|SP|35|84|36|4|KDYR", "Cam Schlittler|SP|25|84|0.8|1|K|1",
      "Luis Gil|SP|27|78|0.8|1|K|2", "Will Warren|SP|26|77|0.8|1|K|1", "Ryan Weathers|SP|26|76|1.5|1||3", "Clarke Schmidt|SP|30|78|4.5|1|MYR|5",
      "David Bednar|RP|31|84|7|1|K", "Camilo Doval|RP|29|80|6|1|K|4", "Fernando Cruz|RP|36|78|1.5|1|K|3", "Tim Hill|RP|36|75|3|1|M",
      "Mark Leiter Jr.|RP|35|74|2.5|1|K", "Jake Bird|RP|30|73|0.8|1|M|1"
    ],
    TB: [
      "Junior Caminero|3B|22|88|0.8|1|P|2", "Yandy Diaz|1B|34|81|12|1|CE", "Jonathan Aranda|1B|28|80|0.8|1|CE|3", "Chandler Simpson|CF|25|74|0.8|1|SC|1",
      "Cedric Mullins|CF|31|74|7|1|S", "Jonny DeLuca|RF|27|71|0.8|1|SG|2", "Taylor Walls|SS|29|72|2|1|G|4", "Carson Williams|SS|23|74|0.8|1|GP|1",
      "Ben Williamson|3B|25|71|0.8|1|G|1", "Hunter Feduccia|C|28|68|0.8|1||1", "Nick Fortes|C|29|68|2|1|A|3", "Gavin Lux|2B|28|74|5.5|1|C",
      "Drew Rasmussen|SP|30|84|8|2|ML", "Shane McClanahan|SP|29|82|7|1|K|5", "Ryan Pepiot|SP|28|80|0.8|1|K|3", "Nick Martinez|SP|35|77|13|1|LM",
      "Steven Matz|SP|35|75|7.5|2|L", "Ian Seymour|SP|27|77|0.8|1|L|1", "Joe Boyle|SP|27|73|0.8|1|K|1", "Griffin Jax|RP|31|83|3.7|1|K|5",
      "Edwin Uceta|RP|28|79|0.8|1|K|2", "Garrett Cleavinger|RP|32|79|1.5|1|K|4", "Hunter Bigge|RP|28|74|0.8|1|K|1", "Kevin Kelly|RP|28|73|0.8|1|M|2",
      "Bryan Baker|RP|31|75|1.4|1||4"
    ],
    TOR: [
      "Vladimir Guerrero Jr.|1B|27|91|35.7|14|CEP", "George Springer|DH|36|82|25|1|P", "Kazuma Okamoto|3B|30|81|15|4|P", "Daulton Varsho|CF|30|78|9.5|1|GP",
      "Alejandro Kirk|C|27|80|11.6|5|CE", "Andres Gimenez|2B|27|76|21.4|5|GS", "Ernie Clement|3B|30|76|3.5|1|CG|4", "Addison Barger|RF|26|79|0.8|1|PA|2",
      "Nathan Lukes|LF|31|72|0.8|1|C|2", "Davis Schneider|LF|27|72|0.8|1|E|2", "Myles Straw|CF|31|70|6.25|1|SG", "Anthony Santander|LF|31|76|18.5|4|PX",
      "Tyler Heineman|C|35|67|1.4|1|",
      "Dylan Cease|SP|30|86|30|7|K", "Kevin Gausman|SP|35|83|22|1|K", "Shane Bieber|SP|31|83|16|1|L", "Jose Berrios|SP|32|79|18.7|3|D",
      "Trey Yesavage|SP|23|83|1.2|1|K|0", "Eric Lauer|SP|31|76|2.2|1||5", "Max Scherzer|SP|41|75|3|1|K", "Jeff Hoffman|RP|33|81|11|2|K",
      "Tyler Rogers|RP|35|80|12.3|3|M", "Yimi Garcia|RP|35|78|5.5|1|K", "Louis Varland|RP|28|80|1.2|1|K|3", "Braydon Fisher|RP|25|75|0.8|1|K|1",
      "Mason Fluharty|RP|24|74|0.8|1||1", "Brendon Little|RP|29|75|0.8|1|M|2"
    ],
    CWS: [
      "Munetaka Murakami|3B|26|82|17|2|P", "Colson Montgomery|SS|24|78|0.8|1|PG|1", "Andrew Benintendi|LF|31|73|15.6|2|C", "Chase Meidroth|2B|24|74|0.8|1|CE|1",
      "Miguel Vargas|1B|26|74|0.8|1|E|2", "Lenyn Sosa|2B|26|73|0.8|1|P|2", "Kyle Teel|C|24|76|0.8|1|E|1", "Edgar Quero|C|23|72|0.8|1|E|1",
      "Mike Tauchman|RF|35|72|1.5|1|E", "Brooks Baldwin|CF|25|70|0.8|1|S|1", "Austin Hays|LF|30|73|6|1|P", "Derek Hill|CF|30|69|0.8|1|SG",
      "Luisangel Acuna|2B|24|70|0.8|1|S|1",
      "Shane Smith|SP|26|80|0.8|1|K|1", "Davis Martin|SP|29|77|0.8|1|L|2", "Sean Burke|SP|26|74|0.8|1|K|1", "Jonathan Cannon|SP|25|73|0.8|1|M|2",
      "Anthony Kay|SP|31|73|4|1|", "Grant Taylor|RP|24|78|0.8|1|K|1", "Seranthony Dominguez|RP|31|79|10|2|K", "Jordan Leasure|RP|27|74|0.8|1|K|2",
      "Mike Vasil|RP|26|76|0.8|1||1", "Cam Booser|RP|33|73|0.8|1|K|1", "Brandon Eisert|RP|28|72|0.8|1||1", "Chris Murphy|RP|27|71|0.8|1||1"
    ],
    CLE: [
      "Jose Ramirez|3B|33|91|24.6|7|CEPS", "Steven Kwan|LF|28|80|6|1|CEG|4", "Kyle Manzardo|1B|25|75|0.8|1|P|2", "Bo Naylor|C|26|73|2|1|AE|3",
      "Brayan Rocchio|SS|25|72|0.8|1|G|3", "Gabriel Arias|SS|26|72|1.5|1|AP|3", "Angel Martinez|CF|24|71|0.8|1|S|2", "Chase DeLauter|RF|24|75|0.8|1|C|1",
      "Daniel Schneemann|2B|29|71|0.8|1||2", "Rhys Hoskins|1B|33|74|4|1|PE", "C.J. Kayfus|1B|24|72|0.8|1||1", "George Valera|LF|25|71|0.8|1|P|1",
      "Austin Hedges|C|33|64|3|1|G",
      "Tanner Bibee|SP|27|82|4|1|L|3", "Gavin Williams|SP|26|83|3|1|K|3", "Logan Allen|SP|27|74|0.8|1||3", "Joey Cantillo|SP|26|76|0.8|1|K|2",
      "Slade Cecconi|SP|26|76|0.8|1|L|2", "Parker Messick|SP|25|78|0.8|1|L|1", "Cade Smith|RP|27|87|0.8|1|K|2", "Hunter Gaddis|RP|28|80|0.8|1|M|3",
      "Erik Sabrowski|RP|28|77|0.8|1|K|1", "Tim Herrin|RP|29|74|0.8|1||3", "Matt Festa|RP|33|72|1|1|", "Nic Enright|RP|29|72|0.8|1||1"
    ],
    DET: [
      "Riley Greene|LF|25|84|6.25|1|PG|4", "Kerry Carpenter|RF|28|79|4.1|1|P|4", "Spencer Torkelson|1B|26|79|4.1|1|P|4", "Gleyber Torres|2B|29|79|22|1|CE",
      "Dillon Dingler|C|27|78|0.8|1|AG|2", "Colt Keith|3B|24|75|4.6|6|C", "Zach McKinstry|SS|31|74|2.6|1|G|5", "Javier Baez|SS|33|73|24.5|2|G",
      "Wenceel Perez|RF|26|72|0.8|1|S|2", "Parker Meadows|CF|26|73|0.8|1|SG|2", "Matt Vierling|CF|29|73|3.8|1|G|4", "Jake Rogers|C|31|69|2.4|1|AG",
      "Tarik Skubal|SP|29|96|32|1|KLMD", "Framber Valdez|SP|32|86|38.3|3|MD", "Jack Flaherty|SP|30|80|20|1|K", "Casey Mize|SP|29|79|5|1|M|5",
      "Reese Olson|SP|27|76|0.8|1|X|3", "Troy Melton|SP|25|76|0.8|1|K|1", "Justin Verlander|SP|43|75|13|1|", "Jackson Jobe|SP|23|78|0.8|1|KYR|1",
      "Will Vest|RP|31|80|2.5|1|K|4", "Kyle Finnegan|RP|34|79|9.5|2|K", "Kenley Jansen|RP|38|79|11|1|M", "Tyler Holton|RP|30|76|0.8|1|L|3",
      "Brant Hurter|RP|27|74|0.8|1|M|2", "Tommy Kahnle|RP|36|74|7.8|1|K", "Beau Brieske|RP|28|72|0.8|1||3"
    ],
    KC: [
      "Bobby Witt Jr.|SS|26|95|25.6|10|SGAPC", "Vinnie Pasquantino|1B|28|80|4|1|CP|3", "Salvador Perez|C|36|78|13|2|P", "Maikel Garcia|3B|26|82|3.5|1|CSG|3",
      "Jac Caglianone|RF|23|74|0.8|1|P|1", "Jonathan India|2B|29|75|8|1|E", "Isaac Collins|LF|28|76|0.8|1|E|1", "Kyle Isbel|CF|29|72|2.5|1|G|4",
      "Carter Jensen|C|22|75|0.8|1|EP|1", "Lane Thomas|RF|30|73|5|1|S", "Michael Massey|2B|28|72|2.5|1||3",
      "Cole Ragans|SP|28|85|4.6|1|K|3", "Seth Lugo|SP|36|80|15|2|ML", "Michael Wacha|SP|34|80|18|2|L", "Kris Bubic|SP|28|82|5|1|L",
      "Noah Cameron|SP|26|78|0.8|1|L|1", "Stephen Kolek|SP|29|74|0.8|1|M|2", "Bailey Falter|SP|29|72|4.5|1|L|5", "Carlos Estevez|RP|33|80|11|1|K",
      "Lucas Erceg|RP|31|81|2.5|1|K|3", "Matt Strahm|RP|34|79|7.5|1|K", "John Schreiber|RP|32|76|3|1|M|5", "Daniel Lynch IV|RP|29|74|1.5|1||5",
      "Steven Cruz|RP|27|72|0.8|1|K|2"
    ],
    MIN: [
      "Byron Buxton|CF|32|84|15.4|3|PSG", "Royce Lewis|3B|27|76|3|1|P|4", "Matt Wallner|RF|28|76|0.8|1|PE|3", "Luke Keaschall|2B|23|77|0.8|1|CS|1",
      "Brooks Lee|SS|25|73|0.8|1|C|2", "Ryan Jeffers|C|29|76|6.3|1|P", "Trevor Larnach|LF|29|74|4.6|1|P|5", "Kody Clemens|1B|30|72|0.8|1|P|3",
      "Josh Bell|1B|33|73|5|1|P", "Victor Caratini|C|32|72|7|2|E", "Austin Martin|LF|27|71|0.8|1|E|2", "Edouard Julien|2B|27|70|0.8|1|E|3",
      "James Outman|CF|29|68|0.8|1||3",
      "Joe Ryan|SP|30|86|7.5|1|KL|4", "Pablo Lopez|SP|30|84|18.3|2|KLYR", "Bailey Ober|SP|31|77|5|1|L|5", "Simeon Woods Richardson|SP|25|74|0.8|1||3",
      "Taj Bradley|SP|25|75|0.8|1|K|3", "Zebby Matthews|SP|26|76|0.8|1|L|1", "David Festa|SP|26|73|0.8|1|K|2", "Mick Abel|SP|24|73|0.8|1|K|1",
      "Cole Sands|RP|28|76|0.8|1||2", "Justin Topa|RP|35|73|1.5|1|M", "Kody Funderburk|RP|29|72|0.8|1||2", "Eric Orze|RP|28|73|0.8|1|K|1",
      "Travis Adams|RP|26|71|0.8|1||1"
    ],
    ATH: [
      "Nick Kurtz|1B|23|88|0.8|1|PE|1", "Brent Rooker|DH|31|83|12|5|P", "Lawrence Butler|RF|25|80|5.4|7|PS", "Shea Langeliers|C|28|81|5.5|1|PA|4",
      "Jacob Wilson|SS|24|81|0.8|1|C|2", "Tyler Soderstrom|LF|24|79|7|7|P", "Zack Gelof|2B|26|72|0.8|1|P|3", "Max Muncy|3B|23|72|0.8|1||1",
      "Denzel Clarke|CF|26|72|0.8|1|GS|1", "Jeff McNeil|2B|34|74|15.75|1|C", "Darell Hernaiz|SS|24|68|0.8|1||2",
      "Luis Severino|SP|32|78|22.5|2|M", "Jeffrey Springs|SP|33|79|10.5|2|L", "J.T. Ginn|SP|27|77|0.8|1|M|1", "Jacob Lopez|SP|28|77|0.8|1|K|1",
      "Jack Perkins|SP|26|76|0.8|1|K|1", "Mitch Spence|SP|28|72|0.8|1||2", "Luis Morales|SP|23|74|0.8|1|K|1", "Jose Leclerc|RP|32|74|10|1|K",
      "Hogan Harris|RP|29|75|0.8|1||2", "Justin Sterner|RP|30|74|0.8|1||1", "Tyler Ferguson|RP|26|74|0.8|1|K|1", "Michael Kelly|RP|33|73|0.8|1||2"
    ],
    HOU: [
      "Yordan Alvarez|DH|29|90|38|3|PCE", "Jose Altuve|2B|36|79|30|4|C", "Carlos Correa|SS|31|79|33|3|G", "Jeremy Pena|SS|28|84|7.4|1|GSC|4",
      "Christian Walker|1B|35|74|20|2|P", "Isaac Paredes|3B|27|80|9.4|1|PE|5", "Yainer Diaz|C|27|77|4.5|1|P|3", "Jake Meyers|CF|30|74|4.4|1|G|5",
      "Cam Smith|RF|23|76|0.8|1|A|1", "Zach Dezenzo|LF|26|71|0.8|1|P|1", "Jesus Sanchez|RF|28|74|6.8|1|P|5", "Brice Matthews|2B|24|70|0.8|1|S|1",
      "Cesar Salazar|C|30|66|0.8|1||2",
      "Hunter Brown|SP|27|89|4.3|1|KM|4", "Tatsuya Imai|SP|28|84|18|3|KL", "Cristian Javier|SP|29|79|21.2|2|K", "Lance McCullers Jr.|SP|32|75|17|1|M",
      "Spencer Arrighetti|SP|26|75|0.8|1|K|2", "Mike Burrows|SP|26|76|0.8|1|K|1", "Josh Hader|RP|32|87|19|4|K", "Bryan Abreu|RP|29|84|5.4|1|K|5",
      "Bryan King|RP|29|78|0.8|1|M|2", "Bennett Sousa|RP|31|76|0.8|1|K|3", "Enyel De Los Santos|RP|30|74|1.5|1|K", "Kaleb Ort|RP|34|72|1|1|K"
    ],
    LAA: [
      "Mike Trout|RF|34|82|35.45|5|PE", "Zach Neto|SS|25|84|3|1|PSG|3", "Jo Adell|RF|27|78|4.5|1|PA|5", "Logan O'Hoppe|C|26|74|0.8|1|P|3",
      "Nolan Schanuel|1B|24|76|0.8|1|CE|3", "Christian Moore|2B|23|71|0.8|1|P|1", "Josh Lowe|LF|28|74|4|1|S|5", "Jorge Soler|DH|34|73|13|1|P",
      "Vaughn Grissom|2B|25|70|0.8|1||3", "Travis d'Arnaud|C|37|68|6|1|", "Bryce Teodosio|CF|27|69|0.8|1|SG|1", "Oswald Peraza|3B|26|69|0.8|1|G|3",
      "Yusei Kikuchi|SP|35|79|21.3|2|K", "Grayson Rodriguez|SP|26|80|0.8|1|KX|3", "Jose Soriano|SP|27|80|2.5|1|KM|3", "Reid Detmers|SP|27|77|2.5|1|K|4",
      "Jack Kochanowicz|SP|25|72|0.8|1|M|2", "Alek Manoah|SP|28|72|2|1|", "Chase Silseth|SP|26|72|0.8|1||2", "Kirby Yates|RP|39|80|5|1|K",
      "Robert Stephenson|RP|33|76|11|1|K", "Ben Joyce|RP|25|79|0.8|1|KX|2", "Brock Burke|RP|29|75|1.5|1||4", "Ryan Zeferjahn|RP|28|74|0.8|1|K|1",
      "Drew Pomeranz|RP|37|74|4|1|", "Sam Bachman|RP|26|72|0.8|1|K|2"
    ],
    SEA: [
      "Cal Raleigh|C|29|92|17.5|5|PAG", "Julio Rodriguez|CF|25|89|17.5|9|PSGA", "Randy Arozarena|LF|31|80|14|1|PS", "Josh Naylor|1B|29|82|18.5|5|CP",
      "J.P. Crawford|SS|31|76|10.3|1|EG", "Brendan Donovan|2B|29|79|5.8|1|CE|4", "Cole Young|2B|22|73|0.8|1|C|1", "Dominic Canzone|RF|28|74|0.8|1|P|3",
      "Luke Raley|RF|31|73|2.5|1|P|5", "Victor Robles|RF|29|72|4.75|1|SG", "Leo Rivas|SS|28|68|0.8|1|S|1", "Blake Hunt|C|27|66|0.8|1|A|1",
      "Logan Gilbert|SP|29|87|8.5|1|KL|4", "George Kirby|SP|28|85|6.5|1|L|4", "Bryan Woo|SP|26|86|4.8|1|KL|3", "Luis Castillo|SP|33|81|22.75|2|KM",
      "Bryce Miller|SP|27|79|2.6|1|K|3", "Emerson Hancock|SP|27|73|0.8|1||2", "Andres Munoz|RP|27|87|4.5|3|K", "Matt Brash|RP|28|81|1.6|1|K|3",
      "Gabe Speier|RP|31|80|1.6|1|K|3", "Eduard Bazardo|RP|31|77|0.8|1|M|2", "Jose A. Ferrer|RP|26|78|0.8|1|M|2", "Carlos Vargas|RP|26|74|0.8|1|K|1",
      "Collin Snider|RP|30|73|0.8|1|M|1"
    ],
    TEX: [
      "Corey Seager|SS|32|88|32.5|6|PCE", "Wyatt Langford|LF|24|84|0.8|1|PS|2", "Josh Jung|3B|28|77|4|1|P|4", "Jake Burger|1B|30|75|4.3|1|P|4",
      "Evan Carter|CF|23|77|0.8|1|ES|2", "Brandon Nimmo|RF|33|80|20.25|5|E", "Joc Pederson|DH|34|72|18.5|1|P", "Josh Smith|2B|28|74|2.5|1|E|3",
      "Kyle Higashioka|C|36|68|6.25|1|P", "Ezequiel Duran|2B|27|71|0.8|1|S|3", "Sam Haggerty|LF|32|68|1|1|S", "Alejandro Osuna|RF|23|69|0.8|1||1",
      "Jacob deGrom|SP|38|87|37|3|KL", "Nathan Eovaldi|SP|36|84|25|2|L", "MacKenzie Gore|SP|27|83|5.5|1|K|4", "Jack Leiter|SP|26|78|0.8|1|K|2",
      "Kumar Rocker|SP|26|74|1.5|1|K|2", "Jacob Latz|SP|30|74|0.8|1|L|3", "Cody Bradford|SP|28|74|0.8|1|L|3", "Robert Garcia|RP|30|78|0.8|1|K|3",
      "Shawn Armstrong|RP|35|78|4|1|K", "Cole Winn|RP|26|74|0.8|1|K|1", "Caleb Boushley|RP|32|72|0.8|1|M|1", "Tyler Alexander|RP|32|72|1.5|1|L"
    ],
    ATL: [
      "Ronald Acuna Jr.|RF|28|90|17|3|PSE", "Matt Olson|1B|32|85|22|3|PE", "Austin Riley|3B|29|81|21.2|7|P", "Ozzie Albies|2B|29|79|7|1|S",
      "Michael Harris II|CF|25|78|9|6|SG", "Drake Baldwin|C|25|80|0.8|1|PE|1", "Sean Murphy|C|31|74|15|3|PA", "Ha-Seong Kim|SS|30|76|20|1|GS",
      "Jurickson Profar|LF|33|76|14|2|E", "Mike Yastrzemski|LF|35|72|11.5|2|E", "Eli White|CF|31|68|1.5|1|SG", "Nacho Alvarez Jr.|SS|22|68|0.8|1||1",
      "Chris Sale|SP|37|88|18|1|KL", "Spencer Strider|SP|27|85|12.5|4|K", "Spencer Schwellenbach|SP|25|84|0.8|1|LX|2", "Reynaldo Lopez|SP|32|78|10|2|K",
      "Grant Holmes|SP|30|75|0.8|1||2", "Hurston Waldrep|SP|24|77|0.8|1|K|1", "Bryce Elder|SP|27|73|0.8|1|M|3", "Raisel Iglesias|RP|36|82|16|1|L",
      "Robert Suarez|RP|35|83|15|3|K", "Pierce Johnson|RP|35|75|7|1|K", "Dylan Lee|RP|32|80|2|1|L|4", "Joe Jimenez|RP|31|74|9|1|KX",
      "Aaron Bummer|RP|32|76|9.5|1|M", "Tyler Kinley|RP|35|75|5|1|K"
    ],
    MIA: [
      "Kyle Stowers|LF|28|80|0.8|1|P|3", "Xavier Edwards|SS|26|78|2|1|SC|3", "Otto Lopez|2B|27|76|0.8|1|G|3", "Agustin Ramirez|C|24|76|0.8|1|P|1",
      "Jakob Marsee|CF|24|77|0.8|1|SE|1", "Connor Norby|3B|26|72|0.8|1|P|2", "Owen Caissie|RF|23|74|0.8|1|P|1", "Griffin Conine|RF|28|70|0.8|1|P|1",
      "Heriberto Hernandez|DH|26|71|0.8|1|P|1", "Liam Hicks|C|26|72|0.8|1|E|1", "Graham Pauley|3B|25|69|0.8|1||1", "Javier Sanoja|2B|23|69|0.8|1|C|1",
      "Sandy Alcantara|SP|30|83|17.3|1|MD", "Eury Perez|SP|23|83|0.8|1|K|2", "Max Meyer|SP|27|78|0.8|1|K|3", "Braxton Garrett|SP|28|75|2|1|LX|4",
      "Janson Junk|SP|30|74|0.8|1|L|2", "Adam Mazur|SP|25|72|0.8|1||1", "Pete Fairbanks|RP|32|80|13|1|K", "Calvin Faucher|RP|30|76|0.8|1|M|3",
      "Anthony Bender|RP|31|76|0.8|1|K|3", "Tyler Phillips|RP|28|75|0.8|1|L|2", "Ronny Henriquez|RP|26|77|0.8|1|K|2", "Andrew Nardi|RP|28|73|0.8|1|K|3",
      "Lake Bachar|RP|31|72|0.8|1|K|1"
    ],
    NYM: [
      "Juan Soto|RF|27|94|51|14|EPC", "Francisco Lindor|SS|32|89|34.1|6|PSG", "Bo Bichette|3B|28|83|42|3|C", "Marcus Semien|2B|35|76|25|3|G",
      "Jorge Polanco|1B|32|77|20|2|PE", "Francisco Alvarez|C|24|77|2.5|1|P|3", "Mark Vientos|DH|26|74|1.5|1|P|3", "Brett Baty|LF|26|74|0.8|1|P|3",
      "Luis Robert Jr.|CF|28|79|20|1|PSG", "Tyrone Taylor|CF|32|71|4.8|1|G", "Luis Torrens|C|30|68|2|1|A|4", "Ronny Mauricio|SS|25|70|0.8|1|P|2",
      "Freddy Peralta|SP|30|86|8|1|K", "Kodai Senga|SP|33|80|15|2|K", "Sean Manaea|SP|34|78|25|2|K", "Clay Holmes|SP|33|78|12.7|2|M",
      "David Peterson|SP|30|79|7|1|M", "Nolan McLean|SP|24|83|0.8|1|KM|1", "Jonah Tong|SP|23|78|0.8|1|K|1", "Devin Williams|RP|31|84|17|3|K",
      "Luke Weaver|RP|32|79|11|2|K", "A.J. Minter|RP|32|77|11|1|LX", "Brooks Raley|RP|38|74|4.5|1|", "Huascar Brazoban|RP|36|74|0.8|1|K|2",
      "Ryne Stanek|RP|34|74|4|1|K"
    ],
    PHI: [
      "Bryce Harper|1B|33|87|27.5|7|PE", "Kyle Schwarber|DH|33|88|30|5|PE", "Trea Turner|SS|33|86|27.3|7|CS", "Alec Bohm|3B|29|77|10|1|C",
      "J.T. Realmuto|C|35|76|15|3|A", "Brandon Marsh|CF|28|76|4.2|1|S|5", "Bryson Stott|2B|28|76|5|1|SC|4", "Adolis Garcia|RF|33|74|10|1|PA",
      "Justin Crawford|LF|22|75|0.8|1|SC|1", "Otto Kemp|3B|26|71|0.8|1||1", "Edmundo Sosa|SS|30|71|4|1|G", "Rafael Marchan|C|27|67|0.8|1||2",
      "Weston Wilson|LF|31|68|0.8|1|P|1",
      "Cristopher Sanchez|SP|29|91|10.8|4|ML", "Zack Wheeler|SP|36|88|42|2|KLDX", "Jesus Luzardo|SP|28|85|11|1|K", "Aaron Nola|SP|33|80|24.6|4|L",
      "Taijuan Walker|SP|33|72|18|1|", "Andrew Painter|SP|23|78|0.8|1|K|1", "Jhoan Duran|RP|28|88|7.5|1|K|4", "Jose Alvarado|RP|31|78|9|1|K",
      "Orion Kerkering|RP|25|79|0.8|1|K|2", "Brad Keller|RP|30|80|11|2|M", "Tanner Banks|RP|34|75|1.5|1|L|3", "Max Lazar|RP|27|73|0.8|1||1"
    ],
    WSH: [
      "James Wood|LF|23|86|0.8|1|PE|2", "CJ Abrams|SS|25|80|5.3|1|SP|4", "Dylan Crews|RF|24|75|0.8|1|S|2", "Daylen Lile|RF|23|76|0.8|1|C|1",
      "Keibert Ruiz|C|27|70|8.75|6|C", "Harry Ford|C|23|75|0.8|1|SE|1", "Brady House|3B|23|72|0.8|1|P|1", "Jacob Young|CF|26|72|0.8|1|SG|2",
      "Nasim Nunez|SS|25|68|0.8|1|SG|1", "Andres Chaparro|1B|27|70|0.8|1|P|1", "Robert Hassell III|CF|24|69|0.8|1|S|1", "Jose Tena|2B|25|69|0.8|1||2",
      "Cade Cavalli|SP|27|77|0.8|1|K|2", "Jake Irvin|SP|29|74|0.8|1||3", "Mitchell Parker|SP|26|72|0.8|1||2", "Brad Lord|SP|25|74|0.8|1||1",
      "DJ Herz|SP|25|72|0.8|1|KYR|2", "Shinnosuke Ogasawara|SP|28|70|1.75|2|L", "Andrew Alvarez|SP|26|70|0.8|1||1", "Clayton Beeter|RP|27|75|0.8|1|K|1",
      "PJ Poulin|RP|29|73|0.8|1||1", "Cole Henry|RP|26|73|0.8|1|K|1", "Jackson Rutledge|RP|27|72|0.8|1|K|2", "Orlando Ribalta|RP|27|72|0.8|1|K|1"
    ],
    CHC: [
      "Alex Bregman|3B|32|83|35|5|CE", "Pete Crow-Armstrong|CF|24|87|0.8|1|SGP|2", "Seiya Suzuki|RF|31|81|17|1|PE", "Ian Happ|LF|31|79|20.3|1|EG",
      "Dansby Swanson|SS|32|79|25.3|5|G", "Nico Hoerner|2B|29|81|11.7|1|CGS", "Michael Busch|1B|28|81|0.8|1|PE|2", "Carson Kelly|C|31|75|6|2|",
      "Moises Ballesteros|C|22|74|0.8|1|C|1", "Matt Shaw|3B|24|73|0.8|1||1", "Miguel Amaya|C|27|71|0.8|1||3", "Kevin Alcantara|CF|23|70|0.8|1|PS|1",
      "Shota Imanaga|SP|32|83|22|1|L", "Matthew Boyd|SP|35|83|14.5|1|L", "Cade Horton|SP|24|84|0.8|1|K|1", "Jameson Taillon|SP|34|77|18|1|L",
      "Edward Cabrera|SP|28|81|3.5|1|K|4", "Justin Steele|SP|30|82|6|1|LYR|5", "Colin Rea|SP|35|73|5|1|", "Ben Brown|SP|26|74|0.8|1|K|2",
      "Daniel Palencia|RP|26|80|0.8|1|K|2", "Phil Maton|RP|33|78|7.5|2|M", "Caleb Thielbar|RP|39|74|3|1|L", "Porter Hodge|RP|25|76|0.8|1|K|2",
      "Hoby Milner|RP|35|74|3|1|L", "Ryan Brasier|RP|38|73|2|1|"
    ],
    CIN: [
      "Elly De La Cruz|SS|24|85|1.4|1|SPA|3", "TJ Friedl|CF|30|77|5.7|1|SG|5", "Spencer Steer|1B|28|75|3.7|1|P|4", "Matt McLain|2B|26|74|0.8|1|S|3",
      "Tyler Stephenson|C|29|76|6.8|1|P|5", "Eugenio Suarez|3B|34|80|15|1|P", "Sal Stewart|3B|22|76|0.8|1|P|1", "Noelvi Marte|RF|24|74|0.8|1|P|3",
      "Will Benson|RF|28|71|0.8|1|P|3", "JJ Bleday|LF|28|71|1.5|1|P|4", "Jose Trevino|C|33|69|3.3|1|G", "Blake Dunn|CF|27|68|0.8|1|S|1",
      "Hunter Greene|SP|26|87|8.5|4|K", "Andrew Abbott|SP|27|84|4|1|L|3", "Nick Lodolo|SP|28|83|3.5|1|L|4", "Brady Singer|SP|29|78|12|1|",
      "Chase Burns|SP|23|83|0.8|1|K|1", "Rhett Lowder|SP|24|76|0.8|1|M|1", "Brandon Williamson|SP|28|72|0.8|1||3", "Emilio Pagan|RP|35|79|9|2|K",
      "Tony Santillan|RP|29|78|0.8|1|K|3", "Graham Ashcraft|RP|28|79|0.8|1|K|3", "Sam Moll|RP|34|73|1.5|1|L", "Scott Barlow|RP|33|74|3|1|",
      "Connor Phillips|RP|25|74|0.8|1|K|1"
    ],
    MIL: [
      "Jackson Chourio|LF|22|84|10.5|7|PSG", "Christian Yelich|DH|34|79|26|3|E", "William Contreras|C|28|86|6.4|1|PE|4", "Brice Turang|2B|26|83|4|1|SGE|3",
      "Sal Frelick|RF|26|79|3|1|CG|3", "Joey Ortiz|SS|28|73|0.8|1|G|2", "Andrew Vaughn|1B|28|76|5.8|1|P|5", "Garrett Mitchell|CF|27|74|0.8|1|S|3",
      "Blake Perkins|CF|29|70|0.8|1|G|3", "Jake Bauers|1B|30|71|1.5|1|P|4", "Luis Rengifo|3B|29|72|6|1|S", "Eric Haase|C|33|66|1.5|1|P",
      "Jacob Misiorowski|SP|24|85|0.8|1|K|1", "Brandon Woodruff|SP|33|82|22|1|KL", "Quinn Priester|SP|25|79|0.8|1|M|2", "Chad Patrick|SP|27|77|0.8|1|M|1",
      "Logan Henderson|SP|24|76|0.8|1|K|1", "Brandon Sproat|SP|25|75|0.8|1|K|1", "Robert Gasser|SP|27|73|0.8|1|LX|2", "Trevor Megill|RP|32|84|5|1|K|5",
      "Abner Uribe|RP|26|84|0.8|1|K|2", "Aaron Ashby|RP|28|79|1|1|K|4", "Jared Koenig|RP|32|77|0.8|1|L|2", "Grant Anderson|RP|29|75|0.8|1|M|3",
      "Angel Zerpa|RP|26|75|1.2|1|M|3", "Nick Mears|RP|29|74|0.8|1|K|3"
    ],
    PIT: [
      "Oneil Cruz|CF|27|80|3.3|1|PSA|4", "Bryan Reynolds|RF|31|77|15|4|E", "Brandon Lowe|2B|31|79|10.5|1|P", "Ryan O'Hearn|1B|32|77|14.5|2|PE",
      "Spencer Horwitz|1B|28|74|0.8|1|E|2", "Nick Gonzales|2B|27|72|0.8|1|C|3", "Jake Mangum|LF|30|71|0.8|1|S|1", "Henry Davis|C|26|67|0.8|1|A|3",
      "Joey Bart|C|29|71|1.8|1|P|4", "Jared Triolo|3B|28|70|0.8|1|G|3", "Liover Peguero|SS|25|68|0.8|1|S|2", "Tommy Pham|LF|38|70|4|1|E",
      "Paul Skenes|SP|24|96|0.9|1|KLM|2", "Mitch Keller|SP|30|80|15.4|3|D", "Bubba Chandler|SP|23|80|0.8|1|K|1", "Braxton Ashcraft|SP|26|78|0.8|1|K|1",
      "Carmen Mlodzinski|SP|27|74|0.8|1||3", "Hunter Barco|SP|25|72|0.8|1|L|1", "Jared Jones|SP|24|80|0.8|1|KYR|2", "Dennis Santana|RP|30|80|3|1|K|4",
      "Isaac Mattson|RP|30|74|0.8|1|K|2", "Colin Holderman|RP|30|74|1.5|1|M|4", "Mason Montgomery|RP|25|76|0.8|1|K|1", "Justin Lawrence|RP|31|72|0.8|1|M|4",
      "Kyle Nicolas|RP|27|72|0.8|1|K|2"
    ],
    STL: [
      "Ivan Herrera|C|26|80|3|1|PE|3", "Masyn Winn|SS|24|80|0.8|1|GAS|3", "Alec Burleson|1B|27|78|3|1|C|3", "Jordan Walker|RF|24|72|0.8|1|P|3",
      "Lars Nootbaar|LF|28|76|5.4|1|EX|5", "Victor Scott II|CF|25|72|0.8|1|SG|2", "Nolan Gorman|3B|26|72|3|1|P|4", "JJ Wetherholt|2B|23|77|0.8|1|CE|0",
      "Pedro Pages|C|27|70|0.8|1|G|2", "Thomas Saggese|2B|24|70|0.8|1||1", "Nathan Church|LF|25|69|0.8|1|C|1", "Jose Fermin|SS|27|67|0.8|1||1",
      "Matthew Liberatore|SP|26|78|2|1|L|4", "Dustin May|SP|28|77|12.5|1|K", "Michael McGreevy|SP|26|76|0.8|1|L|2", "Andre Pallante|SP|27|74|0.8|1|M|3",
      "Kyle Leahy|SP|28|74|0.8|1||2", "Richard Fitts|SP|26|74|0.8|1||1", "Hunter Dobbins|SP|26|72|0.8|1||1", "Riley O'Brien|RP|31|80|0.8|1|K|1",
      "JoJo Romero|RP|29|77|2|1|L|4", "Matt Svanson|RP|26|74|0.8|1|K|1", "Chris Roycroft|RP|28|74|0.8|1||1", "Gordon Graceffo|RP|26|72|0.8|1||1"
    ],
    ARI: [
      "Ketel Marte|2B|32|89|19.2|5|CEP", "Corbin Carroll|RF|25|88|13.6|5|SPG", "Geraldo Perdomo|SS|26|86|11.25|4|EGC", "Gabriel Moreno|C|26|79|3.5|1|AC|4",
      "Lourdes Gurriel Jr.|LF|32|76|14|2|PYR", "Nolan Arenado|3B|35|74|21|2|G", "Alek Thomas|CF|26|71|2.5|1|G|4", "Pavin Smith|1B|30|75|2|1|E",
      "Jordan Lawlar|3B|23|72|0.8|1|S|1", "Tim Tawa|2B|27|70|0.8|1|P|1", "Blaze Alexander|SS|27|70|0.8|1|A|2", "Adrian Del Castillo|C|26|71|0.8|1|P|1",
      "Jose Herrera|C|29|67|0.8|1||3",
      "Zac Gallen|SP|30|81|22|1|K", "Merrill Kelly|SP|37|80|20|2|L", "Eduardo Rodriguez|SP|33|76|20|2|", "Ryne Nelson|SP|28|79|0.8|1|L|3",
      "Brandon Pfaadt|SP|27|76|0.8|1|L|3", "Michael Soroka|SP|28|74|5|1|K", "Corbin Burnes|SP|31|88|35|5|KMDYR", "Kevin Ginkel|RP|32|76|3|1|K|5",
      "Andrew Saalfrank|RP|28|75|0.8|1|L|2", "Jalen Beeks|RP|32|74|1.5|1|", "Paul Sewald|RP|36|74|3|1|K", "Taylor Clarke|RP|33|72|1.5|1|",
      "Juan Morillo|RP|27|73|0.8|1|K|1", "Justin Martinez|RP|25|80|0.8|1|KYR|2", "A.J. Puk|RP|31|77|3|1|KYR"
    ],
    COL: [
      "Hunter Goodman|C|26|80|0.8|1|P|2", "Ezequiel Tovar|SS|24|75|9|6|G", "Brenton Doyle|CF|28|73|2.6|1|SGA|3", "Jordan Beck|LF|25|74|0.8|1|P|2",
      "Mickey Moniak|RF|28|73|2.5|1|P|5", "Kyle Karros|3B|23|71|0.8|1|G|1", "Willi Castro|2B|29|74|6.4|2|S", "Jake McCarthy|LF|28|72|3.5|1|S|4",
      "Warming Bernabel|1B|24|69|0.8|1||1", "Adael Amador|2B|23|69|0.8|1|S|1", "Tyler Freeman|RF|27|71|0.8|1|C|3", "Ryan Ritter|SS|25|68|0.8|1|G|1",
      "Braxton Fulford|C|26|66|0.8|1||1",
      "Kyle Freeland|SP|33|73|15|1|", "Chase Dollander|SP|24|75|0.8|1|K|1", "Ryan Feltner|SP|29|73|2.3|1||4", "Michael Lorenzen|SP|34|74|8|1|M",
      "Tanner Gordon|SP|28|70|0.8|1||2", "Antonio Senzatela|SP|31|70|15|1|", "McCade Brown|SP|26|71|0.8|1|K|1", "Victor Vodnik|RP|26|77|0.8|1|K|2",
      "Seth Halvorsen|RP|26|77|0.8|1|K|1", "Jimmy Herget|RP|32|75|1|1|M|4", "Juan Mejia|RP|25|73|0.8|1|K|1", "Jaden Hill|RP|26|72|0.8|1|K|1",
      "Zach Agnos|RP|25|71|0.8|1||1"
    ],
    LAD: [
      "Shohei Ohtani|DH|31|99|46|8|PWS", "Mookie Betts|SS|33|85|32.5|7|CE", "Freddie Freeman|1B|36|85|27|2|CE", "Kyle Tucker|RF|29|90|60|4|PE",
      "Will Smith|C|31|87|14|8|E", "Max Muncy|3B|35|81|13|1|PE", "Teoscar Hernandez|LF|33|80|22|2|P", "Tommy Edman|2B|31|78|15|4|GS",
      "Andy Pages|CF|25|81|0.8|1|PG|2", "Miguel Rojas|SS|37|72|5|1|G", "Enrique Hernandez|LF|34|70|6.5|1|G", "Alex Call|LF|31|71|1.6|1|G|4",
      "Hyeseong Kim|2B|27|72|4.2|2|SG", "Dalton Rushing|C|25|72|0.8|1|P|1",
      "Yoshinobu Yamamoto|SP|27|92|27|10|KLM", "Tyler Glasnow|SP|32|85|27|3|K", "Blake Snell|SP|33|87|36|4|K", "Roki Sasaki|SP|24|82|0.8|1|K|1",
      "Emmet Sheehan|SP|26|81|0.8|1|K|2", "Justin Wrobleski|SP|25|74|0.8|1||1", "Edwin Diaz|RP|32|88|23|3|K", "Tanner Scott|RP|31|79|18|3|K",
      "Alex Vesia|RP|30|81|4|1|K|5", "Blake Treinen|RP|38|78|11|1|M", "Anthony Banda|RP|32|76|2|1|L|5", "Ben Casparius|RP|27|76|0.8|1|K|1",
      "River Ryan|SP|27|75|0.8|1|KYR|1"
    ],
    SD: [
      "Manny Machado|3B|33|86|31|8|PGA", "Fernando Tatis Jr.|RF|27|89|24.3|9|PSA", "Jackson Merrill|CF|23|84|10.2|8|CP", "Xander Bogaerts|SS|33|75|25.5|7|C",
      "Jake Cronenworth|2B|32|75|10|5|EG", "Gavin Sheets|1B|30|75|5|1|P", "Ramon Laureano|LF|31|78|6.5|1|PA", "Freddy Fermin|C|31|71|3.5|1|G|4",
      "Nick Castellanos|DH|34|72|0.8|1|P", "Jose Iglesias|SS|36|68|3|1|G", "Bryce Johnson|CF|30|67|0.8|1|SG|2", "Elias Diaz|C|35|67|2|1|A",
      "Michael King|SP|31|85|25|3|KM", "Nick Pivetta|SP|33|83|13.75|3|K", "Joe Musgrove|SP|33|77|20|1|LX", "JP Sears|SP|30|73|4|1||4",
      "Randy Vasquez|SP|27|72|0.8|1||2", "German Marquez|SP|31|72|8|1|K", "Mason Miller|RP|27|92|0.9|1|K|2", "Jeremiah Estrada|RP|27|80|0.8|1|K|2",
      "Adrian Morejon|RP|27|82|2|1|M|4", "Jason Adam|RP|34|81|6.5|1|KX", "David Morgan|RP|26|75|0.8|1|K|1", "Bradgley Rodriguez|RP|22|76|0.8|1|K|1",
      "Wandy Peralta|RP|34|75|5.5|2|M", "Ron Marinaccio|RP|30|72|0.8|1|K|3"
    ],
    SF: [
      "Rafael Devers|1B|29|86|29.1|9|PC", "Matt Chapman|3B|33|80|25|4|GPA", "Willy Adames|SS|30|79|26|6|PG", "Jung Hoo Lee|CF|27|77|18.9|3|CG",
      "Heliot Ramos|LF|26|75|2.5|1|P|3", "Patrick Bailey|C|27|74|2.5|1|GA|3", "Luis Arraez|2B|29|76|12|1|C", "Harrison Bader|RF|32|75|10|2|G",
      "Bryce Eldridge|1B|21|76|0.8|1|P|1", "Casey Schmitt|2B|27|71|0.8|1|G|3", "Christian Koss|SS|28|69|0.8|1||1", "Drew Gilbert|RF|25|70|0.8|1||1",
      "Logan Webb|SP|29|88|18|3|MD", "Robbie Ray|SP|34|81|25|1|K", "Landen Roupp|SP|27|78|0.8|1|M|2", "Tyler Mahle|SP|31|78|10|1|K",
      "Adrian Houser|SP|33|76|11|2|M", "Hayden Birdsong|SP|24|74|0.8|1|K|2", "Kai-Wei Teng|SP|27|71|0.8|1||1", "Ryan Walker|RP|30|80|2|1|M|3",
      "Erik Miller|RP|28|80|0.8|1|K|2", "Randy Rodriguez|RP|26|82|0.8|1|KYR|2", "Jose Butto|RP|28|76|0.8|1||3", "Joel Peguero|RP|28|75|0.8|1|K|1",
      "Tristan Beck|RP|30|74|0.8|1||2", "Spencer Bivens|RP|31|74|0.8|1|M|1", "Caleb Kilian|RP|28|72|0.8|1||1"
    ]
  };
  // Top prospects in each organization (start in the minors)
  D.prospects = {
    BAL: ["Enrique Bradfield Jr.|CF|24|67|78", "Ike Irish|C|22|63|82", "Wehiwa Aloy|SS|21|62|81", "Luis De Leon|SP|22|63|80"],
    BOS: ["Franklin Arias|SS|20|63|84", "Kyson Witherspoon|SP|21|63|83", "Luis Perales|SP|22|64|80"],
    NYY: ["Spencer Jones|CF|25|70|82", "George Lombard Jr.|SS|21|65|84", "Carlos Lagrange|SP|22|65|85", "Elmer Rodriguez|SP|22|66|80"],
    TB: ["Xavier Isaac|1B|22|64|82", "Brody Hopkins|SP|24|68|82", "Theo Gillen|CF|20|61|84", "Aidan Smith|CF|21|61|82"],
    TOR: ["Arjun Nimmala|SS|20|60|84", "JoJo Parker|SS|19|58|83", "Ricky Tiedemann|SP|23|66|80"],
    CWS: ["Noah Schultz|SP|22|68|88", "Hagen Smith|SP|22|65|84", "Braden Montgomery|RF|22|63|83", "Caleb Bonemer|SS|20|60|82"],
    CLE: ["Travis Bazzana|2B|23|69|86", "Angel Genao|SS|21|62|80", "Ralphy Velazquez|1B|20|61|82", "Jaison Chourio|CF|21|60|80"],
    DET: ["Kevin McGonigle|SS|21|72|91", "Max Clark|CF|21|67|88", "Bryce Rainer|SS|20|60|84", "Josue Briceno|1B|21|63|82", "Thayron Liranzo|C|22|63|80"],
    KC: ["Blake Mitchell|C|21|61|82", "Ben Kudrna|SP|23|64|80", "David Shields|SP|21|60|80", "Kendry Chourio|SP|18|56|84"],
    MIN: ["Walker Jenkins|CF|21|68|90", "Emmanuel Rodriguez|CF|23|66|82", "Kaelen Culpepper|SS|23|65|83", "Marek Houston|SS|22|62|80", "Charlee Soto|SP|20|59|80"],
    ATH: ["Leo De Vries|SS|19|64|90", "Jamie Arnold|SP|22|64|85", "Gage Jump|SP|23|66|80", "Wei-En Lin|SP|20|58|80"],
    HOU: ["Xavier Neyens|SS|19|57|83", "Walker Janek|C|24|62|77", "Miguel Ullola|SP|23|63|78"],
    LAA: ["Tyler Bremner|SP|21|63|84", "Caden Dana|SP|22|67|80", "George Klassen|SP|24|64|79", "Nelson Rada|CF|20|60|80"],
    SEA: ["Colt Emerson|SS|20|66|90", "Kade Anderson|SP|21|66|87", "Lazaro Montes|RF|21|63|85", "Felnin Celesten|SS|20|60|84", "Michael Arroyo|2B|21|62|80"],
    TEX: ["Sebastian Walcott|SS|20|64|89", "Alejandro Rosario|SP|24|66|83", "Gavin Fien|SS|19|57|83", "Winston Santos|SP|24|63|78"],
    ATL: ["Cam Caminiti|SP|19|57|84", "JR Ritchie|SP|22|66|81", "Didier Fuentes|SP|21|65|82", "Owen Murphy|SP|22|62|80"],
    MIA: ["Thomas White|SP|21|65|88", "Robby Snelling|SP|22|67|84", "Joe Mack|C|23|64|80", "Aiva Arquette|SS|22|62|82"],
    NYM: ["Carson Benge|CF|23|69|85", "A.J. Ewing|CF|21|61|80", "Ryan Clifford|1B|22|64|79", "Elian Pena|SS|18|55|84"],
    PHI: ["Aidan Miller|SS|22|67|86", "Gage Wood|SP|22|62|81", "Dante Nori|CF|21|60|79"],
    WSH: ["Eli Willits|SS|18|58|88", "Jarlin Susana|SP|22|64|84", "Travis Sykora|SP|22|64|83", "Seaver King|SS|23|62|79"],
    CHC: ["Jaxon Wiggins|SP|24|66|83", "Jefferson Rojas|SS|21|61|81", "Cristian Hernandez|SS|22|60|79"],
    CIN: ["Alfredo Duno|C|20|59|84", "Edwin Arroyo|SS|22|64|80", "Tyson Lewis|SS|20|58|81", "Steele Hall|SS|19|56|82"],
    MIL: ["Jesus Made|SS|19|64|91", "Jett Williams|SS|22|68|82", "Cooper Pratt|SS|21|63|83", "Luis Pena|SS|19|58|84", "Jeferson Quero|C|23|64|80"],
    PIT: ["Konnor Griffin|SS|20|68|94", "Seth Hernandez|SP|20|58|86", "Termarr Johnson|2B|22|63|80", "Jhostynxon Garcia|LF|23|67|80", "Thomas Harrington|SP|24|65|78"],
    STL: ["Rainiel Rodriguez|C|19|58|85", "Liam Doyle|SP|22|63|85", "Quinn Mathews|SP|25|66|79", "Joshua Baez|RF|22|62|80"],
    ARI: ["Ryan Waldschmidt|LF|23|66|83", "Tommy Troy|2B|24|65|78", "Slade Caldwell|CF|20|58|80", "Demetrio Crisantes|2B|21|60|79"],
    COL: ["Charlie Condon|RF|22|65|86", "Ethan Holliday|SS|19|60|89", "Gabriel Hughes|SP|24|62|78", "Cole Carrigg|CF|24|63|78"],
    LAD: ["Josue De Paula|LF|21|66|86", "Zyhir Hope|RF|21|64|84", "Mike Sirota|CF|22|63|82", "Eduardo Quintero|CF|20|60|83", "Jackson Ferris|SP|22|64|80"],
    SD: ["Ethan Salas|C|20|62|86", "Kash Mayfield|SP|21|62|81", "Jagger Haynes|SP|19|56|82"],
    SF: ["Josuar Gonzalez|SS|18|55|86", "Bo Davidson|CF|23|64|79", "Carson Whisenhunt|SP|25|67|78", "Gavin Kilen|SS|21|61|81"]
  };
})(this.FO = this.FO || {});
