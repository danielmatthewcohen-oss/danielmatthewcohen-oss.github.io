// Shared utilities for the multi-sport engine (NBA, NHL, MLB, soccer). Seeded RNG lives on F.L.rng so saves resume exactly.
(function (F) {
  'use strict';
  F.rand = function () {
    var L = F.L;
    var t = (L.rng = (L.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  F.randInt = function (a, b) { return a + Math.floor(F.rand() * (b - a + 1)); };
  F.chance = function (p) { return F.rand() < p; };
  F.pick = function (arr) { return arr[Math.floor(F.rand() * arr.length)]; };
  F.gauss = function (mean, sd) {
    var u = 1 - F.rand(), v = F.rand();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  F.poisson = function (lam) {
    if (lam <= 0) return 0;
    if (lam > 30) return Math.max(0, Math.round(F.gauss(lam, Math.sqrt(lam))));
    var Lm = Math.exp(-lam), k = 0, p = 1;
    do { k++; p *= F.rand(); } while (p > Lm);
    return k - 1;
  };
  F.shuffle = function (arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(F.rand() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  };
  F.weighted = function (items, wfn) {
    var tot = 0, i, w = [];
    for (i = 0; i < items.length; i++) { w[i] = Math.max(0, wfn ? wfn(items[i], i) : items[i]); tot += w[i]; }
    if (tot <= 0) return items[Math.floor(F.rand() * items.length)];
    var r = F.rand() * tot;
    for (i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  };
  F.clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  F.round1 = function (x) { return Math.round(x * 10) / 10; };
  F.sum = function (arr, f) { var s = 0; for (var i = 0; i < arr.length; i++) s += f ? f(arr[i], i) : arr[i]; return s; };
  F.avg = function (arr, f) { return arr.length ? F.sum(arr, f) / arr.length : 0; };
  F.money = function (m) {
    if (m == null || isNaN(m)) return '-';
    var neg = m < 0; m = Math.abs(m);
    var cur = (F.S && F.S.currency) || '$';
    var s = m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(1) : m.toFixed(2);
    return (neg ? '-' : '') + cur + s + 'M';
  };
  F.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  F.ordinal = function (n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  F.hashStr = function (str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  // Linear interpolation over [[x,y],...] sorted by x.
  F.interp = function (pts, x) {
    if (x <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
  };

  // ---- Name pools by region (generated players, coaches, executives) ----
  var P = F.NAMES = {
    us: {
      first: ('James John Michael David Chris Marcus Jordan Tyler Brandon Justin Anthony Malik Darius Jalen Isaiah Elijah Josiah Caleb Jaylen Trey Devin Cameron Terrell Andre Jamal Xavier Tre ' +
        'Kendall Dante Jaden Cole Mason Logan Hunter Ryan Kyle Zach Austin Blake Garrett Connor Luke Drew Grant Cade Bryce Jace DeAndre Rashad Cedric Reggie Kobe Amari Kamari Nate Will Ben ' +
        'Sam Max Noah Ethan Owen Jack Henry Carter Wyatt Brady Tanner Chase Colby Davion Jermaine Terrance Tyrone Desmond Javon Khalil Keenan Darnell Isaac Micah Gabe Silas Bo Tate Reid ' +
        'Kenyon Omar Ahmad Matt Nick Jake Josh Tommy Shane Spencer Trevor Colton Bryson Landon Easton Jaxon Brody Dawson Ty').split(' '),
      last: ('Smith Johnson Williams Brown Jones Davis Miller Wilson Moore Taylor Anderson Thomas Jackson White Harris Martin Thompson Robinson Clark Lewis Walker Hall Allen Young King Wright ' +
        'Scott Green Baker Adams Nelson Hill Campbell Mitchell Roberts Carter Phillips Evans Turner Parker Collins Edwards Stewart Morris Murphy Cook Rogers Morgan Cooper Peterson Reed Bailey ' +
        'Bell Kelly Howard Ward Cox Richardson Wood Watson Brooks Bennett Gray James Hayes Price Sanders Myers Long Ross Foster Powell Jenkins Perry Russell Sullivan Washington Butler Barnes ' +
        'Fisher Henderson Coleman Simmons Patterson Jordan Reynolds Hamilton Graham Wallace Woods Cole West Owens Marshall Harrison Gibson McDonald Bryant Dixon Hunt Holmes Palmer Wagner ' +
        'Black Stone Mills Grant Boyd Mack Lane Pierce Booker Battle Okafor Diallo Brennan Gallagher Doyle McCarthy Fitzgerald Whitfield Strickland Hale Ritter Sutton Kemp Vance Hollis').split(' ')
    },
    ca: {
      first: 'Connor Liam Ethan Logan Owen Nathan Tyler Brayden Cole Dylan Jake Mitchell Brett Ryan Nolan Carter Mason Cody Jordan Riley Evan Zach Shane Travis Kyle Bo Brady Cale Macklin Quinn'.split(' '),
      last: 'MacDonald Campbell Tremblay Gagnon Roy Cote Bouchard Gauthier Morin Lavoie Fortin Gagne Ouellet Pelletier Belanger Levesque Bergeron Leblanc Paquette Girard Simard Boucher Caron Beaulieu Cloutier Dube Poirier Fournier Lapointe Leclerc Lefebvre Poulin Thibault Desjardins Hebert Stewart Murray Fraser Robertson McKenzie Sinclair Boyd Duncan Ferguson'.split(' ')
    },
    nordic: {
      first: 'Elias Oliver Lucas William Hugo Oscar Viktor Erik Isak Filip Axel Emil Anton Rasmus Mikael Jesper Leo Ville Aleksi Juuso Kasper Mathias Jonas Nils Gustav Linus Albin Lukas Joel Eetu'.split(' '),
      last: 'Johansson Andersson Karlsson Nilsson Eriksson Larsson Olsson Persson Svensson Lindberg Lindqvist Berglund Sandberg Holm Nyberg Virtanen Korhonen Makinen Nieminen Lehtonen Heikkinen Laine Koskinen Jarvinen Hansen Pedersen Nielsen Jensen Larsen Olsen Halvorsen Strand Dahl Lund'.split(' ')
    },
    slav: {
      first: 'Ivan Dmitri Nikita Alexei Sergei Pavel Andrei Artem Kirill Maxim Egor Vladislav Jakub Tomas Lukas Ondrej David Marek Filip Matej Kristian Juraj Michal Dominik Adam Luka Nikola Marko Stefan Milos'.split(' '),
      last: 'Ivanov Petrov Smirnov Kuznetsov Popov Volkov Sokolov Morozov Novikov Fedorov Orlov Zaitsev Nemec Dvorak Novotny Svoboda Cerny Prochazka Horvath Kovac Hudak Varga Jovic Petrovic Nikolic Markovic Djordjevic Kovacevic Babic Novak'.split(' ')
    },
    latin: {
      first: 'Jose Luis Carlos Juan Miguel Angel Jesus Pedro Manuel Rafael Francisco Ramon Victor Eduardo Fernando Ronald Yordan Wander Julio Ezequiel Oneil Starling Vladimir Andres Jhonny Elvis Teoscar Gleyber Eloy Yandy'.split(' '),
      last: 'Rodriguez Martinez Garcia Hernandez Lopez Gonzalez Perez Sanchez Ramirez Torres Flores Rivera Gomez Diaz Reyes Cruz Morales Ortiz Gutierrez Chavez Ramos Mendoza Castillo Vargas Jimenez Herrera Medina Aguilar Soto Pena Guerrero Rosario Mejia Familia Polanco'.split(' ')
    },
    jp: { first: 'Shota Yuki Kenta Haruto Daiki Ryo Takumi Sho Kazuki Yuto'.split(' '), last: 'Sato Suzuki Takahashi Tanaka Watanabe Ito Yamamoto Nakamura Kobayashi Yoshida'.split(' ') },
    en: {
      first: 'Harry Jack Oliver George Charlie Jacob Alfie Freddie Archie Leo Oscar Joshua Ethan Mason Lewis Callum Jordan Kieran Declan Conor Reece Rhys Jamie Ollie Morgan Kai Ben Tom Sam Josh'.split(' '),
      last: 'Smith Jones Taylor Brown Williams Wilson Johnson Davies Robinson Wright Thompson Evans Walker White Roberts Green Hall Wood Jackson Clarke Hughes Edwards Turner Hill Cooper Ward Morris Bennett Barnes Palmer Grealish Shaw Rice Saka Phillips Mount Gibbs Mainoo'.split(' ')
    },
    es: {
      first: 'Pablo Alejandro Daniel Javier Sergio Adrian Alvaro Mario Diego Marcos Hugo Martin Raul Ivan Ruben Alberto Nico Dani Pedro Fermin Gavi Unai Mikel Iker Oihan Aitor Borja Rodrigo Joan Pau'.split(' '),
      last: 'Garcia Fernandez Gonzalez Rodriguez Lopez Martinez Sanchez Perez Gomez Martin Jimenez Ruiz Hernandez Diaz Moreno Alvarez Romero Navarro Torres Dominguez Vazquez Ramos Gil Serrano Molina Blanco Suarez Castro Ortega Rubio Merino Zubimendi Oyarzabal'.split(' ')
    },
    it: {
      first: 'Lorenzo Alessandro Francesco Andrea Matteo Leonardo Gabriele Riccardo Tommaso Davide Federico Giacomo Nicolo Marco Luca Simone Pietro Filippo Mattia Samuele Daniele Manuel Gianluca Sandro'.split(' '),
      last: 'Rossi Russo Ferrari Esposito Bianchi Romano Colombo Ricci Marino Greco Bruno Gallo Conti DeLuca Mancini Costa Giordano Rizzo Lombardi Moretti Barbieri Fontana Santoro Mariani Rinaldi Caruso Ferrara Galli'.split(' ')
    },
    de: {
      first: 'Lukas Leon Finn Jonas Paul Felix Luis Maximilian Elias Noah Ben Tim Niklas Julian Jan Moritz Florian Kai Leroy Jamal Florian Joshua Nico Robin Marvin Jannik Timo Kevin Dennis Mats'.split(' '),
      last: 'Muller Schmidt Schneider Fischer Weber Meyer Wagner Becker Schulz Hoffmann Schafer Koch Bauer Richter Klein Wolf Schroder Neumann Schwarz Zimmermann Braun Kruger Hofmann Hartmann Lange Schmitt Werner Krause Kimmich Gnabry'.split(' ')
    },
    fr: {
      first: 'Lucas Hugo Louis Gabriel Arthur Jules Adam Raphael Theo Nathan Enzo Mathis Tom Noah Kylian Antoine Ousmane Randal Aurelien Eduardo Warren Desire Bradley Rayan Maxence Malo Wesley Ibrahima Moussa Youssouf'.split(' '),
      last: 'Martin Bernard Dubois Thomas Robert Richard Petit Durand Leroy Moreau Simon Laurent Lefebvre Michel Garcia David Bertrand Roux Vincent Fournier Morel Girard Andre Mercier Dupont Lambert Bonnet Francois Diallo Kone Traore Camara Cisse Sangare Fofana'.split(' ')
    },
    pt: {
      first: 'Joao Rodrigo Martim Tomas Goncalo Diogo Afonso Duarte Rafael Pedro Bernardo Vitinha Nuno Ruben Bruno Gabriel Lucas Matheus Vinicius Rodrygo Endrick Raphinha Casemiro Bremer Danilo Savio'.split(' '),
      last: 'Silva Santos Ferreira Pereira Oliveira Costa Rodrigues Martins Jesus Sousa Fernandes Goncalves Gomes Lopes Marques Alves Almeida Ribeiro Pinto Carvalho Teixeira Moreira Correia Mendes Nunes Soares Vieira'.split(' ')
    },
    nl: {
      first: 'Daan Sem Levi Luuk Bram Thijs Jesse Milan Lars Ruben Teun Stijn Jurrien Xavi Ryan Micky Quinten Frenkie Tijjani Cody Denzel Jeremie Joey Matthijs Virgil Nathan Kenneth Wout'.split(' '),
      last: 'deJong Jansen deVries vandenBerg vanDijk Bakker Janssen Visser Smit Meijer deBoer Mulder deGroot Bos Vos Peters Hendriks vanLeeuwen Dekker Brouwer deWit Dijkstra Smits deGraaf vanderMeer Timber Gakpo Reijnders Simons'.split(' ')
    },
    af: {
      first: 'Mohamed Ibrahim Moussa Amadou Sadio Ismaila Kalidou Idrissa Victor Samuel Wilfried Franck Nicolas Serge Yves Achraf Hakim Youssef Sofiane Riyad Ademola Alex Kelechi Wilfred Tariq Edouard Pape Lamine Habib Iliman'.split(' '),
      last: 'Diallo Traore Kone Toure Diop Ndiaye Sarr Fall Gueye Mane Koulibaly Osimhen Lookman Iwobi Ndidi Aina Onuachu Mendy Hakimi Ziyech Mazraoui Aguerd Bennacer Mahrez Zaha Kessie Haller Pepe Amartey Kudus Partey Semenyo'.split(' ')
    }
  };
  F.randName = function (region) {
    var pool = P[region] || P.us;
    return F.pick(pool.first) + ' ' + F.pick(pool.last).replace(/^(de|van|vanden|vander)([A-Z])/, function (m, a, b) { return { de: 'de ', van: 'van ', vanden: 'van den ', vander: 'van der ' }[a] + b; });
  };
})(this.FO = this.FO || {});
