// What Sandy sends to the host and the guest once the table is reserved: one joke for each restaurant.
const jokes = {
  'accademia-del-gusto': 'Es gibt hausgemachte Pasta und Fleisch vom Holzkohlegrill. Beschwerden über zu enge Hosen nimmt Sandy nicht entgegen.',
  ameo: 'Es gibt ein Überraschungsmenü in vier bis sechs Gängen. Bei Sandy gibt es Teigwaren in einem Gang.',
  anoah: 'Es gibt pflanzliches Fine Dining, also Gemüse, das man freiwillig isst. Die Kinder werden es nicht glauben.',
  capet: 'Die Karte ist klein und wechselt. Stundenlang überlegen gilt also nicht.',
  'drei-stuben': 'Das Lokal heisst Drei Stuben, Sandy hat aber nur einen Tisch genommen. Fürs Cordon bleu reicht das.',
  'enoteca-riviera': 'Riviera ganz ohne Stau am Gotthard, dafür mit hausgemachter Pasta. Die Badehose könnt ihr daheim lassen.',
  equitable: 'Alles ist fair, biologisch und regional. Unfair ist nur, dass Sandy daheim bleibt.',
  gyrenbad: 'Das ist bei Turbenthal, also fast schon Ferien. Zur Belohnung gibt es Grill über offenem Feuer. Nehmt Proviant für die Anreise mit.',
  helvetia: 'Es gibt gehobene Schweizer Küche, also Ellbogen vom Tisch. Das Ketchup bleibt bei Sandy und den Kindern.',
  hermanseck: 'Die Küche ist mediterran, regional und schweizerisch. Das Lokal muss sich nicht entscheiden, ihr leider schon.',
  'la-santa-sete': 'Die Küche ist schweizerisch und mediterran. Also pünktlich kommen und viel zu spät heimgehen.',
  marktkueche: 'Die Küche ist vegan. Es kommt kein Tier zu Schaden, nur Sandys Nerven beim Kinderhüten.',
  remy: 'Nein, hier kocht keine Ratte, das war der Film. Gut essen werdet ihr trotzdem.',
  schoenau: 'Hier wird alles geteilt. Ausser die Kinder, die hat Sandy an dem Abend ganz für sich allein.',
  'weisses-roessli': 'Ihr habt zwei bis fünf Gänge. Sandy macht derweil auch fünf Gänge, alle ins Kinderzimmer.',
  franz: 'Wer dieser Franz ist, weiss Sandy auch nicht. Bitte herausfinden und Bericht erstatten.',
  woeschi: 'Es gibt ein Überraschungsmenü am See. Waschen müsst ihr in der Wöschi nichts, das macht Sandy daheim.',
  zebra: 'Zebra steht nicht auf der Karte, dafür französische Bistroküche. «Bonsoir» könnt ihr schon mal üben.',
};
// Restaurants added by hand on /manage have no joke of their own.
const anyJoke = 'Hunger müsst ihr selber mitbringen, an alles andere hat Sandy gedacht.';

// XX:XX stays in the text, because the time is filled in by hand.
export const reservedMessage = (host, guest, restaurant, day) => [
  `Hoi ${[host, guest].filter(Boolean).join(', hoi ')}! 👋`,
  `Sandy hat für euch einen Tisch reserviert: ${restaurant.name}, ${day}, um XX:XX Uhr. 🍽️\n${restaurant.address}`,
  jokes[restaurant.id] || anyJoke,
  'Ihr müsst nur noch auftauchen und geniessen. Den Rest übernimmt Sandy. 💜',
].join('\n\n');
