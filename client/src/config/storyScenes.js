// The people of the story, and every cutscene they play in.

// `look` is what a passer-by's look is made of (see castMember in CharacterMesh.js)
const look = (face, kind, build, skin, hair, hairStyle, colours, more = {}) => ({
  face, kind, build, skin, hair, hairStyle,
  female: false, skirt: false, shorts: false, jeans: false, shoeStyle: 'trainers', extras: [], hat: 'none',
  hatAccent: '#f97316', longSleeve: false, shades: false, print: null, shoes: '#2b2f3a', extra: '#8a5a34', height: 1,
  jacket: colours[0], shirt: colours[1], pants: colours[2], accent: colours[3],
  ...more,
});

export const CAST = {
  courier: { name: 'Night Courier', color: '#ffb020' }, // wears whatever the player wears
  odette: {
    name: 'Odette Quill', color: '#00f0ff',
    look: look(8, 'overalls', 'older', '#9a6440', '#d6d3d1', 'long', ['#0f766e', '#fde68a', '#0f766e', '#fb7185'], { female: true, extras: ['headphones'], height: 0.95 }),
  },
  juno: {
    name: 'Juno Reyes', color: '#ff70b8',
    look: look(14, 'bomber', 'slim', '#c68b5f', '#7f1d1d', 'long', ['#facc15', '#1f2937', '#2f4a73', '#f97316'], { female: true, jeans: true, longSleeve: true, height: 0.98 }),
  },
  bram: {
    name: 'Bram Okafor', color: '#ffb347',
    look: look(5, 'denim', 'heavy', '#6f452c', '#17120f', 'buzz', ['#1e3a5f', '#e2e8f0', '#25324d', '#f97316'], { jeans: true, longSleeve: true, hat: 'cap', shoeStyle: 'boots', height: 1.06 }),
  },
  thorne: {
    name: 'Augustin Thorne', color: '#ef4444',
    look: look(11, 'suit', 'older', '#f3cba8', '#f1f5f9', 'slickback', ['#e8eaf0', '#0f172a', '#e8eaf0', '#ef4444'], { longSleeve: true, shades: true, shoeStyle: 'loafers', shoes: '#ffffff', height: 1.03 }),
  },
  pilar: {
    name: 'Pilar Santoro', color: '#a3e635',
    look: look(20, 'blouse', 'average', '#e2ab80', '#2e1d13', 'long', ['#f4f1ea', '#f4f1ea', '#3a3d4a', '#a3e635'], { female: true, longSleeve: true, extras: ['camera', 'bag'], shoeStyle: 'loafers', height: 0.96 }),
  },
  dez: {
    name: 'Dez Malloy', color: '#fbbf24',
    look: look(23, 'shirt', 'broad', '#f3cba8', '#a9702f', 'afro', ['#f97316', '#fef3c7', '#e9dfc8', '#22d3ee'], { print: 'palms', shades: true, shoeStyle: 'loafers', shoes: '#8a5a34' }),
  },
  mako: {
    name: 'Mako Ide', color: '#38bdf8',
    look: look(26, 'track', 'slim', '#e2ab80', '#17120f', 'long', ['#0ea5e9', '#f4f4f0', '#1f2a44', '#ffffff'], { female: true, longSleeve: true, hat: 'headband', hatAccent: '#f43f5e', height: 0.95 }),
  },
  krall: {
    name: 'Vesna Krall', color: '#f43f5e',
    look: look(32, 'suit', 'slim', '#f3cba8', '#dcb468', 'long', ['#111827', '#f43f5e', '#111827', '#f43f5e'], { female: true, longSleeve: true, shades: true, shoeStyle: 'heels', shoes: '#111827', height: 1.02 }),
  },
  foreman: {
    name: 'Static Crew Foreman', color: '#94a3b8',
    look: look(9, 'builder', 'broad', '#d99a70', '#17120f', 'buzz', ['#6b7280', '#9aa3ad', '#4b5563', '#9ca3af'], { jeans: true, hat: 'hardhat', hatAccent: '#9ca3af', shoeStyle: 'boots', height: 1.04 }),
  },
};

// Keyed by chapter and stage: a scene plays as its stage begins, `:end` once the chapter is paid out.
// `at` is open ground; the cast stands around it. A line is [who, words, { act, view }]:
// act 'point' or 'angry' for the arms, view { x, z } to fly over that place while the words are said.
export const SCENES = {
  'ch-1-old-friend:1': {
    at: { x: 292, z: 262, yaw: 2.09 }, cast: ['foreman', 'odette', 'courier'],
    lines: [
      ['foreman', 'Studio is closed, lady. The phone line was first. The mixing desk is next.', { act: 'angry' }],
      ['odette', 'That desk is older than you are, and it has better manners. Put the bat down.'],
      ['courier', 'Parcel for Nightjar FM. I need a signature.'],
      ['foreman', 'Sign it yourself. Boys, break something!', { act: 'point' }],
    ],
  },
  'ch-2-the-party:1': {
    at: { x: 134, z: 256, yaw: 0 }, cast: ['juno', 'courier'], car: { model: 'banshee', color: '#facc15' },
    lines: [
      ['juno', 'So you are the one who parks on the pavement. Juno Reyes. I drive, you try to keep up.'],
      ['courier', 'Odette says you need a dish on a roof by midnight.'],
      ['juno', 'Club Meridian. Two hired drivers are taking a jammer to the very same roof.', { view: { x: 286, z: -102 } }],
      ['courier', 'And whoever gets there first?'],
      ['juno', 'Owns the air tonight. Take something fast, and do not stop to wave.', { act: 'point' }],
    ],
  },
  'ch-3-back-alley:0': {
    at: { x: 290, z: -72, yaw: 3.14 }, cast: ['bram', 'courier'],
    lines: [
      ['bram', 'Forty kilos of amplifier. I carried it over the bay in a storm, and they carried it out in ten minutes.', { act: 'angry' }],
      ['courier', 'How many of them?'],
      ['bram', 'Four, outside the club. They think it is a fridge.', { view: { x: 286, z: -102 } }],
      ['courier', 'Then let us go and check if it is cold.'],
      ['bram', 'I like you. Get a repaint after. The patrols will be looking for your car, not for you.'],
    ],
  },
  'ch-4-the-chase:0': {
    at: { x: 178, z: 92, yaw: 4.71 }, cast: ['juno', 'bram', 'courier'],
    lines: [
      ['juno', 'Hear that? Nothing. No music, no news. The silence comes by every few minutes.'],
      ['bram', 'It is a black car. I saw it from the tug. It loops over the bridges and never stops for fuel.', { view: { x: 0, z: 78 } }],
      ['courier', 'A car that turns off the radio.'],
      ['juno', 'A car that turns off everybody. Catch it, wreck it, and bring me the box from the boot.', { act: 'point' }],
    ],
  },
  'ch-5-rub-out:0': {
    at: { x: 154, z: -282, yaw: 0 }, cast: ['odette', 'courier'],
    lines: [
      ['odette', 'The decoder points to Studio Cay. They rented a film lot and filled it with noise machines.', { view: { x: 0, z: -292 } }],
      ['courier', 'Who pays for a wall of noise?'],
      ['odette', 'Somebody who has something to say and does not want it heard. Clear the lot, then kill the two red generators.', { act: 'point' }],
      ['courier', 'And you?'],
      ['odette', 'I will be listening. It is what I do.'],
    ],
  },
  'ch-6-the-job:1': {
    at: { x: -208, z: -110, yaw: 3.14 }, cast: ['odette', 'courier', 'juno'],
    lines: [
      ['odette', 'Behind that wall is a grey envelope with our name on it. Without it we are just people with a loud hobby.', { view: { x: -240, z: -102 } }],
      ['juno', 'I can hold the corner for eight seconds. Maybe nine, if they are polite.'],
      ['odette', 'Eight is all I need. Stand in the gold circle with the box and do not move.'],
      ['courier', 'What happens at second nine?'],
      ['odette', 'Every patrol in the quarter learns your name. Run.', { act: 'point' }],
    ],
  },
  'ch-7-keep-friends-close:1': {
    at: { x: 0, z: 64, yaw: 0 }, cast: ['thorne', 'courier', 'odette'], car: { model: 'limo', color: '#f8fafc' },
    lines: [
      ['thorne', 'Forty stations in this city. I bought thirty-nine. Do you know how quiet thirty-nine stations can be?'],
      ['odette', 'We heard. That is why everybody listens to us.'],
      ['thorne', 'A city that listens to everyone obeys no one. Name your price, courier.'],
      ['courier', 'I only deliver things. This one is addressed to you.'],
      ['thorne', 'Pity. Switch off that transmitter.', { act: 'point' }],
    ],
  },
  'ch-7-keep-friends-close:end': {
    at: { x: 0, z: 64, yaw: 3.14 }, cast: ['odette', 'courier', 'juno', 'bram'],
    lines: [
      ['odette', 'This is Nightjar FM, Solmar, and we are still here.'],
      ['bram', 'Turn it up! They should hear it on the boats.', { act: 'angry' }],
      ['juno', 'He had a card in his pocket. Solmar Grand Casino, table nine, paid in advance.', { view: { x: 912, z: -275 } }],
      ['courier', 'So the money is still out there.'],
      ['odette', 'Then so are we.'],
    ],
  },
  'ch-8-vice-casino-heist:1': {
    at: { x: 920, z: -268, yaw: 0 }, cast: ['bram', 'courier'],
    lines: [
      ['bram', 'I have been in there twice. I lost a watch and then I lost the other watch.', { view: { x: 900, z: -275 } }],
      ['courier', 'And Thorne\'s money?'],
      ['bram', 'Sitting in blue chips behind three guards. Enough for a transmitter on every island.'],
      ['courier', 'You take the boat. I will take the door.', { act: 'point' }],
    ],
  },
  'ch-8-vice-casino-heist:end': {
    at: { x: 292, z: 262, yaw: 2.09 }, cast: ['odette', 'courier', 'pilar'],
    lines: [
      ['odette', 'Ten islands, ten transmitters. Courier, this is Pilar Santoro, from Press House.'],
      ['pilar', 'I read Thorne\'s account books last night. He was not the buyer. He was the errand boy.'],
      ['courier', 'Whose errand?'],
      ['pilar', 'Two letters on every page. V. K. Come and see me when you are tired of sleeping.'],
    ],
  },
  'ch-9-first-edition:1': {
    at: { x: -327, z: 32, yaw: 0 }, cast: ['pilar', 'courier'],
    lines: [
      ['pilar', 'Forty years of newspapers in this building, and nobody ever printed her face.'],
      ['courier', 'Whose face?'],
      ['pilar', 'Vesna Krall. She owns the Megaport, and tonight she is at Port Solmar with a bookkeeper and a tame inspector.', { view: { x: -272, z: 300 } }],
      ['courier', 'You want me to stop them?'],
      ['pilar', 'I want you to photograph them. One good picture each. Stay back, and do not scare the pigeons.', { act: 'point' }],
    ],
  },
  'ch-9-first-edition:end': {
    at: { x: -327, z: 30, yaw: 3.67 }, cast: ['pilar', 'courier'],
    lines: [
      ['pilar', 'Look at that. Three faces, one table, one envelope. Front page.'],
      ['courier', 'She will not like it.'],
      ['pilar', 'Nobody ever likes the front page. That is how you know it is the front page.'],
    ],
  },
  'ch-10-stunt-double:1': {
    at: { x: 12, z: -308, yaw: 0 }, cast: ['dez', 'courier'],
    lines: [
      ['dez', 'You! Tall, tired, slightly dented. You are perfect. My stuntman saw the script and took up gardening.', { act: 'point' }],
      ['courier', 'I am here about Krall\'s rent receipts.'],
      ['dez', 'And you shall have them! She rents my back lot every Thursday. But first, one scene. One motorbike. No brakes.'],
      ['courier', 'No brakes in the script, or no brakes on the bike?'],
      ['dez', 'I love this one. Keep it fast, keep it pretty, and action!', { act: 'angry' }],
    ],
  },
  'ch-11-long-shadow:0': {
    at: { x: -292, z: -577, yaw: 0.6 }, cast: ['juno', 'courier'], car: { model: 'comet', color: '#f97316' },
    lines: [
      ['juno', 'Dez\'s receipts name one driver. Green sedan. He leaves the financial district at the same minute every day.', { view: { x: -305, z: -560 } }],
      ['courier', 'We stop him?'],
      ['juno', 'We follow him. Not too close, or he runs. Not too far, or he is gone.'],
      ['courier', 'How close is too close?'],
      ['juno', 'If you can read his mirror, he can read you.', { act: 'point' }],
    ],
  },
  'ch-12-handle-with-care:1': {
    at: { x: 292, z: 262, yaw: 2.09 }, cast: ['odette', 'courier'],
    lines: [
      ['odette', 'Five glass valves. They stopped making them in 1971, so please do not introduce them to a lamp post.'],
      ['courier', 'Where do they go?'],
      ['odette', 'Five relay boxes around the bay. Each one you feed is one more that Krall cannot switch off.', { view: { x: 0, z: -165 } }],
      ['courier', 'Fast or careful?'],
      ['odette', 'Yes.'],
    ],
  },
  'ch-13-low-tide:1': {
    at: { x: 134, z: 256, yaw: 0 }, cast: ['bram', 'courier'],
    lines: [
      ['bram', 'Her crew got nervous last night. They rolled five crates off a barge, right in the bay.', { view: { x: 10, z: 300 } }],
      ['courier', 'What is in them?'],
      ['bram', 'They float, they beep, and the patrol boat wants them too. That is all I need to know.'],
      ['courier', 'I am not much of a sailor.'],
      ['bram', 'Good. Sailors slow down. Take any boat you like!', { act: 'point' }],
    ],
  },
  'ch-14-all-night-live:1': {
    at: { x: 292, z: 262, yaw: 2.09 }, cast: ['odette', 'pilar', 'courier', 'juno'],
    lines: [
      ['pilar', 'I have her names, her payments and her voice on tape. I need ten minutes of clean air.'],
      ['odette', 'You will have it. But the moment you start, she will know exactly where we are.', { act: 'point' }],
      ['juno', 'Three cars just turned off Ocean Drive. Nobody brings three cars to say hello.', { view: { x: 305, z: 222 } }],
      ['courier', 'Start talking, Pilar. I will mind the door.'],
      ['pilar', 'Good evening, Solmar. This is a story about water, money, and silence.'],
    ],
  },
  'ch-15-siren-song:0': {
    at: { x: -327, z: 30, yaw: 0 }, cast: ['pilar', 'courier'],
    lines: [
      ['pilar', 'The broadcast worked. So this morning my whole file disappeared into police headquarters.', { view: { x: -262, z: -355 } }],
      ['courier', 'Who signed for it?'],
      ['pilar', 'A captain with a new boat. The gate opens for anything with a siren, and nobody asks a siren for its papers.'],
      ['courier', 'So I need a siren.'],
      ['pilar', 'Police car, ambulance, fire engine. Be creative. And please bring it back.', { act: 'point' }],
    ],
  },
  'ch-16-high-wire:0': {
    at: { x: 0, z: 64, yaw: 0 }, cast: ['odette', 'bram', 'courier'],
    lines: [
      ['odette', 'Her new jammer is not in a car. It is on the towers, aimed down at all of us.', { view: { x: -250, z: -420 } }],
      ['bram', 'I do not do towers. I do sea level.'],
      ['odette', 'Then the courier flies. Pass close to six masts with this box and each one falls asleep.'],
      ['courier', 'I have never flown anything.'],
      ['odette', 'Nobody has, until they do. There is a helicopter behind the house.', { act: 'point' }],
    ],
  },
  'ch-17-last-bus:0': {
    at: { x: 1000, z: 1150, yaw: 0.52 }, cast: ['bram', 'courier'], car: { model: 'pickup', color: '#f97316' },
    lines: [
      ['bram', 'My sister lives in the stilt village. Krall bought the ground under it, and she wants it empty tonight.', { view: { x: 840, z: 1095 } }],
      ['courier', 'Under the houses? It is water.'],
      ['bram', 'That is what the judge said. Then the judge got a boat too.', { act: 'angry' }],
      ['courier', 'How many people?'],
      ['bram', 'Enough for one bus and no sharp corners. Take it round the island and bring everybody here.'],
    ],
  },
  'ch-18-makos-wager:1': {
    at: { x: -1196, z: 80, yaw: 2.62 }, cast: ['mako', 'courier'], car: { model: 'infernus', color: '#0ea5e9' },
    lines: [
      ['mako', 'You drive a bus like a getaway car. I heard about it. I am Mako. I fix engines for people I do not like.'],
      ['courier', 'People like Krall?'],
      ['mako', 'I built the gate at her Megaport. Win one race for me and I will tell you how to open it.', { view: { x: -1095, z: 350 } }],
      ['courier', 'And if I lose?'],
      ['mako', 'Then you wash my car. It is a very big car. Three rivals, one lap, go!', { act: 'point' }],
    ],
  },
  'ch-19-breakwater:0': {
    at: { x: -994, z: 362, yaw: 5.24 }, cast: ['mako', 'juno', 'courier'],
    lines: [
      ['mako', 'Main gate, yellow lever, count to three. I told them it should be four.'],
      ['juno', 'Six guards, three jammer trucks, and an office with the shipping list in it.', { view: { x: -1060, z: 372 } }],
      ['courier', 'In that order?'],
      ['juno', 'In any order you like, as long as it is loud. I want her looking at the port and not at us.', { act: 'point' }],
    ],
  },
  'ch-19-breakwater:end': {
    at: { x: 292, z: 262, yaw: 2.09 }, cast: ['pilar', 'odette', 'courier'],
    lines: [
      ['pilar', 'The list has one last line. A transmitter the size of a house, delivered to Windward Key.', { view: { x: 1040, z: -885 } }],
      ['odette', 'The observatory. From up there she does not need to jam us. She can talk over everyone at once.'],
      ['courier', 'What would she say?'],
      ['odette', 'Whatever she likes. That is the trouble.'],
    ],
  },
  'ch-20-signal-fire:1': {
    at: { x: 1040, z: -858, yaw: 0.52 }, cast: ['krall', 'courier'],
    lines: [
      ['krall', 'You are the courier. I expected somebody taller.'],
      ['courier', 'I expected somebody busier.'],
      ['krall', 'Thorne wanted silence. He had no imagination. I want one voice, calm and friendly, on every radio, forever.', { view: { x: 1040, z: -915 } }],
      ['courier', 'Yours.'],
      ['krall', 'Somebody has to read the weather. Gentlemen, see our guest off the cliff.', { act: 'point' }],
    ],
  },
  'ch-20-signal-fire:3': {
    at: { x: 1110, z: -850, yaw: 0 }, cast: ['krall', 'courier'],
    lines: [
      ['krall', 'Do you know what that car cost?', { act: 'angry' }],
      ['courier', 'Less than the radio stations.'],
      ['krall', 'They will forget you in a week. Nobody remembers the delivery.'],
      ['courier', 'That is all right. They remember what was in the box.'],
    ],
  },
  'ch-20-signal-fire:end': {
    at: { x: 0, z: 64, yaw: 0 }, cast: ['odette', 'courier', 'juno', 'bram'],
    lines: [
      ['pilar', 'Front page again. They had to print it twice.', { view: { x: 305, z: 0 } }],
      ['bram', 'My sister has her house back. She wants to know if the courier eats fish.'],
      ['juno', 'Mako wants to know if the courier washes cars.'],
      ['courier', 'The courier wants to sleep.'],
      ['odette', 'One song first. Every island is listening, and nobody is telling them what to hear. You choose.'],
      ['courier', 'Something loud.', { act: 'point' }],
    ],
  },
};
