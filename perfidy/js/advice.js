// The strategy guide: what works in this game, for a first game, for somebody who knows the moves, and for somebody who wants more.
// Every figure in it was measured in games against the computer leaders: perfidy-tests/openings.js (the first year) and
// treaty-worth.js (treaties, open centres and support). Measure again after a change to ai.js or dip.js.
(function () {
'use strict';
const { P, POWERS } = D;

/* ---------- the first year, country by country ---------- */
// spring, autumn, what it brought in test games, and who is worth a letter
const YEAR = {
  F: ['Marseilles to Spain. Brest to the Mid-Atlantic. Paris to Picardy.', 'The fleet goes on to Portugal, and Spain holds. If a foreign fleet stands in the English Channel, bring Picardy back to Brest. If not, take Belgium.', 'Spain and Portugal came in every time. Without that look at the Channel, Brest was lost in more than half of the games.', 'Italy nearly always signs, and Germany more often than not. Britain mostly refuses.'],
  E: ['London to the North Sea. Edinburgh to the Norwegian Sea. Liverpool to Edinburgh.', 'Carry the army from Edinburgh to Norway with the North Sea fleet, and support it with the other one.', 'Norway came in every time.', 'Germany and Russia nearly always sign, and France usually does.'],
  G: ['Kiel to Denmark. Berlin to Kiel. Munich to the Ruhr.', 'Kiel to Holland, and Denmark holds. If a foreign army stands in Burgundy, bring the Ruhr back to Munich. If not, try Belgium.', 'Denmark and Holland came in every time. Without that look at Burgundy, Munich was lost in four games out of ten.', 'Austria nearly always signs. Britain says yes about half of the time, and France less often.'],
  R: ['Sevastopol to Rumania. Moscow to Sevastopol. Warsaw to Ukraine. St Petersburg to the Gulf of Bothnia.', 'The northern fleet goes to Sweden. Rumania holds, with Ukraine and Sevastopol supporting it.', 'Rumania came in every time, and Sweden in nine games out of ten.', 'Germany and Austria nearly always sign. Turkey hardly ever does.'],
  T: ['Constantinople to Bulgaria. Smyrna to Constantinople. The fleet stays in Ankara.', 'Bulgaria to Greece, and Constantinople to Bulgaria behind it.', 'Bulgaria came in eight times out of ten this way, and Greece seven. If one centre is enough for you, stay in Bulgaria: that never failed.', 'Austria nearly always signs, and Russia about half of the time.'],
  I: ['Naples to the Ionian Sea. Rome to Apulia. Venice holds.', 'Carry the army from Apulia to Tunis with the fleet. Venice holds.', 'Tunis came in every time. After that, wait for two neighbours to fight each other, and join in.', 'France usually signs. Austria often refuses.'],
  A: ['Budapest to Serbia. Trieste to Albania. Vienna to Trieste.', 'Albania to Greece, with Serbia supporting it. Vienna’s army holds Trieste.', 'Serbia and Greece came in every time. Even so, Trieste was lost in more than half of the games. This is the hardest country.', 'Turkey usually signs, and Russia about half of the time. Try Italy too: it is the one that takes Trieste.'],
};

const list = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
const part = (title, small, html, open) => `<details${open ? ' open' : ''}><summary>${title}<small>${small}</small></summary>${html}</details>`;

const FIRST = `<p>You do not have to win. Five or six centres at the end of the first two years is a good start.</p>` + list([
  '<b>Take an easy country.</b> France, Britain and Turkey sit in a corner, so fewer people can reach you. Choose Gentle rivals and the short game.',
  '<b>Sign with a neighbour first.</b> A neighbour without a treaty attacked in about half of the seasons. With a treaty it was 1 season in 25. You may have two treaties, so use both.',
  '<b>Take what nobody owns.</b> The pale centres near you are the easiest you will ever get. Take them in the first two years.',
  '<b>Stand on it when autumn ends.</b> A centre you walk through in spring is not yours yet.',
  '<b>Give every unit an order.</b> One that has nothing to do can support a neighbour of yours to hold.',
  '<b>At home, promise what you meant to do anyway.</b> If that is one thing too many for now, switch home politics off when you start a new game.',
]);
const NEXT = list([
  '<b>Look behind you every autumn.</b> Before you move on, ask who can reach the city you leave. If a foreign unit is next to it, go back. In test games as Germany, that habit alone took Munich from lost in 4 games of 10 to never lost.',
  '<b>Attack with support, or not at all.</b> A unit alone pushed another one out in 7 attacks of 100. With one support it was 52, and with two or more it was 81.',
  '<b>Attack one country at a time,</b> and have a treaty with the neighbour on the other side.',
  '<b>Cut the support.</b> A unit that is attacked cannot support. A weak attack on the helper can break a strong defence.',
  '<b>Do not leave a door open, even to a friend.</b> When a treaty partner could reach a centre with more units than its owner had near it, 4 in 10 went in. When every centre was guarded, 1 in 25 attacked.',
  '<b>Ask for one thing at a time.</b> A refusal tells you why. Often there is a price, and it may be worth paying.',
  '<b>Build for the next war.</b> Fleets for Britain, Italy and Turkey, armies for Germany, Austria and Russia, some of each for France.',
]);
const MORE = list([
  '<b>Read the board, not the letter.</b> Leaders do sign without meaning it. Look at where their units stand, and at which of your centres they could reach.',
  '<b>Let two neighbours fight.</b> Sign with both, and take from whoever is losing.',
  '<b>Do not run away too early.</b> A leader who is far ahead frightens everybody, and that is a reason for them to break a treaty. If you are the one in front, guard what you have before you take more.',
  '<b>Break a treaty once, and make it count.</b> You cannot sign another for two seasons, and everybody trusts you less. It should win at least two centres, or stop somebody else from winning. If you end level, the one who broke fewer treaties is ahead.',
  '<b>Trust nobody in the last autumn.</b> Treaties were broken about twice as often then as in other seasons.',
  '<b>Keep a favour for the right moment.</b> With the General’s, read a country’s orders in the season you attack it, or when you fear it will attack you.',
  '<b>Call the congress when you lead by one or two.</b> From 1904 it can end the war as it stands. Nobody signs if you would finish first by three or more.',
  '<b>Try Italy, Austria, or Ruthless rivals.</b> In mixed games, Ruthless leaders ended with 6 centres on average, and Gentle ones with 4.',
]);
const SLIPS = list([
  'Attacking everybody at once.',
  'Having no treaty at all, because the first leader said no. Ask the next one.',
  'Two of your own units going for the same place. Neither gets in.',
  'Leaving your home cities full of units. New units can only be raised in a home centre that is empty.',
  'Going for a sixth centre and losing two behind you.',
]);
const WAYS = list([
  '<b>There is no clock.</b> Nothing happens until you press the button, and your game is saved after every step.',
  '<b>Only the keyboard:</b> Tab goes round your units and the places they can reach, Enter chooses, and Escape goes back.',
  '<b>Without sound:</b> everything you hear is also written on the page. The menu turns the sound off.',
  '<b>Less movement:</b> choose “Keep it short” in the menu. If your device is set to reduce motion, the scenes are still pictures.',
  '<b>Larger:</b> use + on the map, or make the whole page larger in your browser.',
  '<b>More help:</b> switch on “Explain things as I play” in the menu.',
  '<b>Simpler:</b> Gentle rivals, the short game, and home politics off.',
  '<b>Only looking:</b> watch the computer play a game first. You see what every leader is really after.',
]);

function year(p, mine) {
  const [spring, autumn, brought, write] = YEAR[p];
  return `<section class="plan" style="--c:${P[p].col}"><h4>${P[p].short}${mine ? ' <em>your country</em>' : ''}</h4><p><b>Spring:</b> ${spring}</p><p><b>Autumn:</b> ${autumn}</p><p>${brought}</p><p><b>Letters:</b> ${write}</p></section>`;
}
// me: the country being played, which then comes first
self.Advice = me => {
  const order = ['F', 'E', 'T', 'G', 'R', 'I', 'A'].filter(p => p !== me);
  return `<h2>Strategy guide</h2><p>Start with the part that fits you. The figures come from test games against these same computer leaders.</p><div class="rules advice">${[
    part('Your first game', 'Six things that are enough to begin with', FIRST, true),
    part('You know the moves', 'How to stop losing what you win', NEXT),
    part('You want more', 'For experienced players', MORE),
    part('A first year for each country', 'Moves that worked in test games', `<p>These are a start, not a rule. If somebody stands in your way, change them.</p>${(me ? [me, ...order] : order).map(p => year(p, p === me)).join('')}`),
    part('Common mistakes', 'Everybody makes these', SLIPS),
    part('Play it your way', 'By keyboard, without sound, or slowly', WAYS),
  ].join('')}</div>`;
};
})();
