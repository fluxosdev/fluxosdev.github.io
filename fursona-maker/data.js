// Everything a person can choose. One flat state object, S, holds the whole character.

// colour slots: [label, default colour, material kind]
export const SLOTS = {
  base: ['Main fur', '#e8823a', 'fur'], second: ['Belly and cheeks', '#fff1dc', 'fur'], accent: ['Markings', '#4a2433', 'fur'], pattern: ['Pattern', '#b9552a', 'fur'],
  earIn: ['Inner ear', '#f2b8a6', 'fur'], hair: ['Hair', '#4a2433', 'hair'], hair2: ['Hair tips', '#ff7a59', 'hair'],
  nose: ['Nose', '#2b1a22', 'gloss'], pads: ['Paw pads', '#f58fa0', 'soft'], claw: ['Claws and hooves', '#3a2c33', 'gloss'], horn: ['Horns and spikes', '#e9d7b4', 'gloss'], beak: ['Beak', '#f2a531', 'gloss'],
  wing: ['Wings', '#d9654a', 'soft'], wing2: ['Wing bones and tips', '#8e3440', 'soft'],
  irisL: ['Left eye', '#2fa79b', 'gloss'], irisR: ['Right eye', '#2fa79b', 'gloss'], sclera: ['Eye white', '#ffffff', 'gloss'], pupil: ['Pupil', '#1c1118', 'gloss'], liner: ['Eyeliner', '#2b1a22', 'soft'], shine: ['Eye shine', '#ffffff', 'glow'],
  brow: ['Brows', '#4a2433', 'soft'], blush: ['Blush', '#ff8f86', 'fur'], mouth: ['Mouth', '#5a1f2c', 'soft'], tongue: ['Tongue', '#f27c8d', 'gloss'], teeth: ['Teeth', '#fffaf0', 'gloss'],
  hat1: ['Headgear', '#f6c445', 'cloth'], hat2: ['Headgear trim', '#ffffff', 'cloth'], hat3: ['Headgear detail', '#e5484d', 'cloth'],
  top1: ['Top', '#fff6e6', 'cloth'], top2: ['Top trim', '#f6c445', 'cloth'], print: ['Print', '#e5484d', 'cloth'],
  bot1: ['Bottoms', '#2f5d8a', 'cloth'], bot2: ['Bottoms trim', '#f3e3c3', 'cloth'],
  out1: ['Outerwear', '#1f8f86', 'cloth'], out2: ['Outerwear trim', '#f6c445', 'cloth'], out3: ['Lining', '#fff1dc', 'cloth'],
  shoe1: ['Footwear', '#e5484d', 'cloth'], shoe2: ['Soles and laces', '#ffffff', 'cloth'],
  eyewear: ['Eyewear', '#2b1a22', 'gloss'], lens: ['Lenses', '#8fe0ff', 'glass'], neck1: ['Neckwear', '#e5484d', 'cloth'], neck2: ['Neckwear detail', '#ffffff', 'cloth'],
  acc1: ['Accessories', '#7a4a2b', 'cloth'], acc2: ['Accessory detail', '#f3e3c3', 'cloth'], held1: ['Held item', '#ff9fb2', 'gloss'], held2: ['Held item detail', '#fff6e6', 'gloss'], lens2: ['Tinted lenses', '#241a2e', 'gloss'], glass: ['Helmet glass', '#cfeeff', 'glass'], glow: ['Halo glow', '#ffe27a', 'glow'], metal: ['Metal', '#e6b84c', 'metal'],
};

const O = (s) => s.split('|').map(x => { const [k, l] = x.split(':'); return [k, l || k[0].toUpperCase() + k.slice(1)]; });
export const OPT = {
  ears: O('pointed|tall:Tall pointed|cat|tufted:Lynx tufts|round|floppy|folded:Half folded|rabbit|lop:Lop|mouse|leaf:Deer|bat|frill:Frilled|gills:Gill fronds|plume:Feather tufts|none'),
  muzzle: O('slim|wolf:Medium|short|round|button|long|reptile|shark:Shark|pointy:Tiny pointed|beak|hooked:Hooked beak|flat'),
  nose: O('triangle|round|small|nostrils|none'),
  mouth: O('smile|neutral|frown|cat:Cat smile|open:Open grin|blep|fangs|none'),
  tail: O('fox:Bushy|wolf|curl:Curled up|cat:Slender|lion:Tufted|stub:Bobtail|ringtail:Plump|squirrel|thin|horse:Flowing|cow:Whip and tuft|otter:Rudder|dragon:Dragon|shark:Shark fin|gecko:Fat gecko|feather:Tail feathers|none'),
  horns: O('none|antlers|dragon:Swept back|ram|goat|bull|unicorn|imp:Little nubs'),
  wings: O('none|feather:Feathered|dragon:Leathery|fairy'),
  back: O('none|spikes|fin:Dorsal fin|mane:Lion mane|ruff:Neck ruff'),
  legs: O('planti:Flat-footed|digi:Digitigrade'),
  feet: O('paws|hooves|talons'),
  face: O('none|muzzle:Muzzle only|cheeks:Muzzle and cheeks|mask:Husky mask|full:Whole face'),
  eyeMark: O('none|bandit:Bandit mask|patches:Panda patches|one:One eye patch|dots:Brow dots|streak:Tear streaks'),
  pattern: O('none|stripes|spots|rosettes|patches|flecks|dapples|gradient:Fade'),
  tailMark: O('none|tip|rings|stripe:Top stripe'),
  tummy: O('none|bib|full:Full front'),
  hair: O('none|tuft|fringe|spiky|mohawk|bob|long|ponytail|curly|sidecut:Side sweep|buns|braids'),
  eyeShape: O('round|tall|almond|bead:Bead'), pupilShape: O('round|slit|goat|heart|star|ring|none'),
  mood: O('open:Bright|happy|sleepy|sly|angry|sad|wink|wide:Surprised'),
  hat: O('none|beanie|cap:Baseball cap|backcap:Backwards cap|tophat:Top hat|witch:Witch hat|crown|tiara|flowers:Flower crown|headphones|goggles:Goggles|party:Party hat|cowboy|beret|santa:Santa hat|chef:Chef hat|viking|propeller|ushanka|bandana|sweatband|bow|halo|bubble:Space helmet'),
  eyewear: O('none|round:Round glasses|square:Square glasses|shades|star:Star shades|monocle|eyepatch|visor'),
  neckwear: O('none|collar|spiked:Spiked collar|bell:Bell collar|choker|bandana|scarf|bowtie:Bow tie|tie:Necktie|lanyard:Con badge|pendant'),
  top: O('none|tee:T-shirt|tank|crop:Crop top|long:Long sleeve|sweater|turtle:Turtleneck|hoodie|shirt:Button-up|raglan|dress'),
  print: O('none|paw|star|heart|bone|bolt|moon|stripes|band:Chest band'),
  bottom: O('none|shorts|pants:Jeans|joggers|leggings|flares|skirt|pleats:Pleated skirt|maxi:Long skirt|overalls|trunks:Swim trunks|tutu'),
  outer: O('none|bomber|varsity|leather:Biker jacket|denim:Denim jacket|ziphoodie:Zip hoodie|cardigan|puffer|vest:Puffer vest|trench:Trench coat|lab:Lab coat|raincoat|poncho|cape|cloak:Hooded cloak|kimono:Haori'),
  shoes: O('none|sneakers|boots|wellies:Rain boots|socks|warmers:Leg warmers'),
  held: O('none|boba:Bubble tea|mug|lolly:Lollipop|wand:Star wand|balloon|sword|book|paint:Paintbrush|sign:Blank sign'),
  extras: O('wrist:Wristbands|spikes:Spiked cuffs|watch|gloves:Fingerless gloves|belt|satchel|backpack|earring:Ear hoops|clip:Star hair clip|tailbow:Tail bow|tailring:Tail rings|anklet|pin:Paw badge|flower:Ear flower'),
  pose: O('relaxed|apose:A-pose|tpose:T-pose|wave|hips:Hands on hips|cheer|rawr|shrug|walk|point:Pointing|think:Thinking'),
  look: O('toon:Cartoon ink|plush|fluff:Fluffy fur|vinyl:Vinyl toy|clay|lowpoly:Low poly|voxel:Blocks|sketch:Pen sketch|retro:32-bit|gold:Statue'),
};

const N = (k, l, a, b, d = 1) => [k, l, a, b, d];
export const SLIDERS = {
  build: [N('head', 'Head size', .6, 1.7), N('neck', 'Neck length', 0, 3), N('torso', 'Torso length', .6, 1.5), N('shoulders', 'Shoulders', .6, 1.6), N('chest', 'Chest', .7, 1.6), N('belly', 'Belly', .6, 2), N('hips', 'Hips', .6, 1.7)],
  limbs: [N('arms', 'Arm length', .6, 1.5), N('armW', 'Arm thickness', .6, 1.8), N('hands', 'Paw size', .6, 1.6), N('legLen', 'Leg length', .45, 1.7), N('legW', 'Leg thickness', .6, 1.8), N('foot', 'Foot size', .7, 1.6)],
  tail: [N('tailLen', 'Tail length', .4, 1.8), N('tailW', 'Tail fluff', .5, 1.8)],
  ears: [N('earSize', 'Ear size', .5, 1.8), N('earAngle', 'Ear angle', -.6, .8, 0)],
  muzzle: [N('muzzleLen', 'Muzzle length', .4, 1.7), N('muzzleW', 'Muzzle width', .6, 1.5), N('cheek', 'Cheeks', .5, 1.5), N('cheekFluff', 'Cheek fluff', 0, 1.6, .8)],
  eyes: [N('eyeSize', 'Eye size', .5, 1.5), N('eyeGap', 'Eye spacing', .75, 1.3), N('eyeY', 'Eye height', -.2, .25, 0), N('irisSize', 'Iris size', .5, 1.3), N('pupilSize', 'Pupil size', .4, 1.6)],
  parts: [N('hornSize', 'Horn size', .5, 1.8), N('wingSize', 'Wing size', .5, 1.8)],
  hair: [N('hairSize', 'Hair volume', .6, 1.6)],
  turn: [N('headTurn', 'Head turn', -.7, .7, 0), N('headTilt', 'Head tilt', -.4, .4, 0), N('headNod', 'Nod', -.35, .35, 0)],
  coat: [N('patScale', 'Pattern size', .5, 2), N('patAmount', 'Pattern coverage', .3, 1.7)],
  chestFluff: [N('chestFluff', 'Chest fluff', 0, 1.6, .7)],
  fur: [N('furLen', 'Fur length', .3, 2.2)],
  line: [N('lineW', 'Ink line width', 0, 2.5)],
};

export const BODY = {
  toony: ['Toony', {}],
  chibi: ['Chibi', { head: 1.35, legLen: .55, torso: .72, arms: .72, hands: 1.1, foot: 1.05, shoulders: .85, neck: .3, eyeSize: 1.12 }],
  slim: ['Slim', { head: .82, legLen: 1.3, torso: 1.05, arms: 1.15, armW: .8, legW: .85, shoulders: .92, belly: .8, hips: .92, hands: .88, foot: .95, neck: 1.6 }],
  curvy: ['Curvy', { head: .85, legLen: 1.2, torso: 1, arms: 1.05, armW: .95, legW: 1.25, shoulders: .9, chest: 1.1, belly: .85, hips: 1.32, hands: .9, neck: 1.3 }],
  buff: ['Buff', { head: .8, legLen: 1.15, torso: 1.12, arms: 1.15, armW: 1.5, legW: 1.35, shoulders: 1.42, chest: 1.4, belly: 1, hips: 1.02, hands: 1.15, foot: 1.15, neck: 1.2 }],
  chubby: ['Chubby', { head: .98, legLen: .8, torso: 1, arms: .92, armW: 1.35, legW: 1.4, shoulders: 1.12, chest: 1.3, belly: 1.75, hips: 1.4, hands: 1.05, cheek: 1.2 }],
  lanky: ['Lanky', { head: .76, legLen: 1.6, torso: 1.12, arms: 1.4, armW: .75, legW: .78, shoulders: .95, belly: .75, hips: .85, neck: 2.2, hands: 1.05, foot: 1.15 }],
};

export const DEF = {
  name: 'Marlowe', species: 'fox', bodyType: 'toony', look: 'toon', pose: 'wave', stage: '#2fb3a8', idle: true,
  ears: 'pointed', muzzle: 'slim', nose: 'triangle', mouth: 'smile', tail: 'fox', horns: 'none', wings: 'none', back: 'none', legs: 'planti', feet: 'paws',
  face: 'cheeks', eyeMark: 'none', pattern: 'none', tailMark: 'tip', tummy: 'bib', gloves: true, socks: true, earTip: true, blaze: false, blush: false, freckles: false, whiskers: false,
  hair: 'none', eyeShape: 'tall', pupilShape: 'round', mood: 'open', brows: true, lashes: false,
  hat: 'none', eyewear: 'none', neckwear: 'none', top: 'none', print: 'none', bottom: 'none', outer: 'none', shoes: 'none', held: 'none', extras: [], openCoat: true,
};
for (const g of Object.values(SLIDERS)) for (const [k, , , , d] of g) DEF[k] = d;
for (const k in SLOTS) DEF['c_' + k] = SLOTS[k][1];

// species presets: parts, then colours in the order base second accent pattern earIn nose iris
const sp = (label, parts, cols, more = {}) => ({ label, parts, cols: cols.split(' '), more });
export const SPECIES = {
  fox: sp('Fox', { gloves: true, socks: true, earTip: true, cheekFluff: 1 }, '#e8823a #fff1dc #4a2433 #b9552a #f2b8a6 #2b1a22 #2fa79b'),
  wolf: sp('Wolf', { muzzle: 'wolf', tail: 'wolf', gloves: false, socks: false, earTip: false, tailMark: 'stripe', chestFluff: 1, cheekFluff: 1.1 }, '#7d8794 #eef0f2 #3f4652 #5a6370 #c9a9a6 #24262c #f0b429'),
  husky: sp('Husky', { muzzle: 'wolf', tail: 'curl', face: 'mask', gloves: false, socks: false, earTip: false, tailMark: 'none', chestFluff: 1 }, '#39414f #ffffff #1f242e #565f6e #e8b9b4 #1b1b20 #4bb7f0', { c_irisR: '#8a5a34' }),
  dog: sp('Dog', { ears: 'floppy', muzzle: 'round', nose: 'round', tail: 'wolf', face: 'muzzle', gloves: false, socks: true, earTip: false, tailMark: 'tip', eyeMark: 'one', mouth: 'blep', cheekFluff: .2, chestFluff: .4 }, '#c98a4b #fff4e2 #7b4a26 #8f5a2e #d99a80 #2b1a18 #6b3f1f', { c_accent: '#7b4a26' }),
  shiba: sp('Shiba', { ears: 'pointed', muzzle: 'short', tail: 'curl', face: 'cheeks', eyeMark: 'dots', gloves: false, socks: false, earTip: false, tailMark: 'none', earSize: .8, cheekFluff: .9 }, '#e3a04f #fffaf0 #fffaf0 #c2803a #fbd9c4 #33211c #5b3a22'),
  hyena: sp('Hyena', { ears: 'round', muzzle: 'wolf', nose: 'round', tail: 'lion', face: 'none', pattern: 'spots', hair: 'mohawk', mouth: 'fangs', gloves: true, socks: true, earTip: false, tailMark: 'tip', tummy: 'bib' }, '#c9a878 #e9d5b0 #4b3628 #6d4f38 #7c5b49 #241a17 #9ac23c', { c_hair: '#4b3628', c_hair2: '#7a583c' }),
  cat: sp('Cat', { ears: 'cat', muzzle: 'short', nose: 'small', mouth: 'cat', tail: 'cat', pattern: 'stripes', whiskers: true, pupilShape: 'slit', gloves: false, socks: true, earTip: false, tailMark: 'none', face: 'muzzle', cheekFluff: .5, chestFluff: .4 }, '#9a9aa6 #ffffff #ffffff #5d5d6c #f4b6bd #e98a98 #8ccf4d'),
  tiger: sp('Tiger', { ears: 'round', muzzle: 'round', nose: 'triangle', mouth: 'fangs', tail: 'cat', pattern: 'stripes', face: 'cheeks', gloves: false, socks: false, earTip: false, tailMark: 'rings', cheekFluff: 1.2, whiskers: true }, '#f0892b #fffaf0 #2c1a1a #2c1a1a #fbe3d0 #c96a63 #f2c230'),
  lion: sp('Lion', { ears: 'round', muzzle: 'round', nose: 'triangle', tail: 'lion', back: 'mane', face: 'muzzle', gloves: false, socks: false, earTip: false, tailMark: 'none', cheekFluff: 0 }, '#e5b25d #fff0d0 #8a4b22 #c08a3c #f0c4a0 #5a2c24 #7a4b1c', { c_hair: '#8a4b22', c_hair2: '#b8662c' }),
  snowleopard: sp('Snow leopard', { ears: 'round', muzzle: 'short', nose: 'triangle', mouth: 'cat', tail: 'ringtail', pattern: 'rosettes', gloves: false, socks: false, earTip: false, tailMark: 'none', tailLen: 1.25, whiskers: true, cheekFluff: .9 }, '#dfe0e4 #ffffff #4a4a58 #55556a #f1cfd0 #b0757d #6fc7c0'),
  rabbit: sp('Rabbit', { ears: 'rabbit', muzzle: 'button', nose: 'small', mouth: 'cat', tail: 'stub', gloves: false, socks: false, earTip: false, tailMark: 'none', face: 'muzzle', cheekFluff: .3 }, '#d9b8a0 #fff8ef #a9826b #b8937b #f7b8bd #e2808e #7d4fa8'),
  bear: sp('Bear', { ears: 'round', muzzle: 'round', nose: 'round', tail: 'stub', gloves: false, socks: false, earTip: false, tailMark: 'none', face: 'muzzle', cheekFluff: 0, chestFluff: .3, bodyType: 'chubby' }, '#7a4a2e #d9a877 #4d2c1b #5f3822 #d9a877 #23150f #3a2217'),
  panda: sp('Panda', { ears: 'round', muzzle: 'round', nose: 'round', tail: 'stub', eyeMark: 'patches', gloves: true, socks: true, earTip: true, tailMark: 'none', face: 'none', tummy: 'none', cheekFluff: 0, chestFluff: 0, bodyType: 'chubby' }, '#fbf8f2 #fbf8f2 #26232b #26232b #3a3640 #1c1a20 #4a3020'),
  redpanda: sp('Red panda', { ears: 'cat', muzzle: 'short', nose: 'round', tail: 'ringtail', face: 'mask', eyeMark: 'streak', gloves: true, socks: true, earTip: false, tailMark: 'rings', cheekFluff: 1.1, tummy: 'full' }, '#c4532a #fff3e2 #3a1c1c #7f2f1a #fff3e2 #241313 #5a2f1a'),
  raccoon: sp('Raccoon', { ears: 'cat', muzzle: 'slim', nose: 'round', tail: 'ringtail', face: 'mask', eyeMark: 'bandit', gloves: true, socks: true, earTip: false, tailMark: 'rings', cheekFluff: 1 }, '#8b8d92 #f3f1ea #2d2d33 #55565c #d8cfc4 #1f1f23 #c98a2b'),
  skunk: sp('Skunk', { ears: 'round', muzzle: 'slim', nose: 'round', tail: 'squirrel', blaze: true, face: 'none', gloves: false, socks: false, earTip: false, tailMark: 'stripe', tummy: 'bib', earSize: .8 }, '#2b2830 #ffffff #ffffff #46424e #e6a2b0 #e6a2b0 #67c05a'),
  squirrel: sp('Squirrel', { ears: 'tufted', muzzle: 'button', nose: 'small', tail: 'squirrel', gloves: false, socks: false, earTip: false, tailMark: 'tip', earSize: .85, cheekFluff: .5 }, '#b5582c #ffeeda #e79a5b #8a3f1e #f2b8a0 #3a1d18 #2b1a18'),
  mouse: sp('Mouse', { ears: 'mouse', muzzle: 'pointy', nose: 'round', tail: 'thin', whiskers: true, gloves: false, socks: false, earTip: false, tailMark: 'none', face: 'muzzle', cheekFluff: 0, chestFluff: .2 }, '#b7b3b8 #ffffff #8c868f #96919a #ffb9c4 #ff8fa3 #2c2430'),
  otter: sp('Otter', { ears: 'round', muzzle: 'round', nose: 'triangle', tail: 'otter', earSize: .55, whiskers: true, gloves: false, socks: false, earTip: false, tailMark: 'none', face: 'cheeks', cheekFluff: 0, tummy: 'full', chestFluff: .2 }, '#6e4a35 #dcbf9e #4a2f22 #573827 #b8917a #221613 #3b2417'),
  bat: sp('Bat', { ears: 'bat', muzzle: 'button', nose: 'small', mouth: 'fangs', tail: 'stub', wings: 'dragon', gloves: false, socks: false, earTip: false, tailMark: 'none', chestFluff: 1.2, back: 'ruff' }, '#5b3f5e #cfa9b8 #3a2740 #46304b #f08aa2 #2a1a2c #f5c33b', { c_wing: '#a8506e', c_wing2: '#3a2740', c_hair: '#cfa9b8', c_hair2: '#e6c8d2' }),
  deer: sp('Deer', { ears: 'leaf', muzzle: 'long', nose: 'round', tail: 'stub', horns: 'antlers', feet: 'hooves', legs: 'digi', pattern: 'flecks', gloves: false, socks: false, earTip: false, tailMark: 'none', cheekFluff: 0, muzzleLen: .8 }, '#b97a45 #fff0dc #6b4023 #fff0dc #f3c9b4 #2a1a16 #4a2a18', { c_claw: '#3a2620', c_horn: '#d9bd90' }),
  goat: sp('Goat', { ears: 'leaf', muzzle: 'long', nose: 'nostrils', tail: 'stub', horns: 'goat', feet: 'hooves', legs: 'digi', pupilShape: 'goat', gloves: false, socks: true, earTip: false, tailMark: 'none', cheekFluff: 0, muzzleLen: .75 }, '#f1ede6 #ffffff #4a4048 #b9a99a #f4bfb6 #8a5a5a #e8b53c', { c_horn: '#8a7a6a' }),
  cow: sp('Cow', { ears: 'leaf', muzzle: 'round', nose: 'nostrils', tail: 'cow', horns: 'bull', feet: 'hooves', pattern: 'patches', gloves: false, socks: false, earTip: false, tailMark: 'none', face: 'muzzle', cheekFluff: 0, chestFluff: 0, bodyType: 'curvy' }, '#fffaf2 #f7b9b3 #2d2528 #2d2528 #f7b9b3 #b8606a #4a2f24'),
  horse: sp('Horse', { ears: 'leaf', earAngle: .7, earSize: .75, muzzle: 'long', nose: 'nostrils', tail: 'horse', hair: 'mohawk', blaze: true, feet: 'hooves', legs: 'digi', gloves: false, socks: true, earTip: false, tailMark: 'none', face: 'none', cheekFluff: 0, chestFluff: 0 }, '#8c4a2c #fff3e4 #3a201a #6d3620 #c98d74 #2b1815 #3f2418', { c_hair: '#2e1a18', c_hair2: '#5a3328' }),
  unicorn: sp('Unicorn', { ears: 'leaf', earAngle: .7, earSize: .75, muzzle: 'long', nose: 'nostrils', tail: 'horse', hair: 'long', horns: 'unicorn', feet: 'hooves', legs: 'digi', gloves: false, socks: false, earTip: false, tailMark: 'none', face: 'none', blush: true, cheekFluff: 0, chestFluff: 0 }, '#fdf4fa #ffffff #ffb3d1 #f3d3ea #ffc7dc #d98bb0 #4fb4e6', { c_hair: '#ff8fbd', c_hair2: '#7fd6e8', c_horn: '#f7cf5a', c_claw: '#f7cf5a' }),
  dragon: sp('Dragon', { ears: 'frill', muzzle: 'reptile', nose: 'nostrils', tail: 'dragon', horns: 'dragon', wings: 'dragon', back: 'spikes', mouth: 'fangs', pupilShape: 'slit', legs: 'digi', gloves: false, socks: false, earTip: false, tailMark: 'none', tummy: 'full', face: 'muzzle', cheekFluff: 0, chestFluff: 0 }, '#3f9c5c #f3e2a4 #246a47 #2f7a4b #f3e2a4 #1f4a35 #ff7a2f', { c_wing: '#f0a04b', c_wing2: '#246a47', c_claw: '#f3e9d0' }),
  lizard: sp('Gecko', { ears: 'none', muzzle: 'flat', nose: 'nostrils', tail: 'gecko', pattern: 'spots', pupilShape: 'slit', gloves: false, socks: false, earTip: false, tailMark: 'rings', face: 'muzzle', cheekFluff: 0, chestFluff: 0, eyeSize: 1.15 }, '#f2c53d #fff6d8 #4a3560 #5a3f73 #f2c53d #6b4a2a #ff7043'),
  shark: sp('Shark', { ears: 'none', muzzle: 'shark', nose: 'nostrils', mouth: 'open', tail: 'shark', back: 'fin', gloves: false, socks: false, earTip: false, tailMark: 'none', tummy: 'full', face: 'cheeks', cheekFluff: 0, chestFluff: 0 }, '#4f7fa3 #f2f7f8 #2f5573 #3b6687 #4f7fa3 #27465e #17232d', { c_horn: '#4f7fa3' }),
  axolotl: sp('Axolotl', { ears: 'gills', muzzle: 'flat', nose: 'none', tail: 'otter', eyeShape: 'bead', blush: true, freckles: true, gloves: false, socks: false, earTip: true, tailMark: 'none', face: 'none', tummy: 'none', cheekFluff: 0, chestFluff: 0, eyeGap: 1.25, eyeSize: .85 }, '#ffc2cf #ffe3e6 #f0567f #f59ab0 #f0567f #d9577a #33202a'),
  bird: sp('Parrot', { ears: 'plume', muzzle: 'hooked', nose: 'none', mouth: 'none', tail: 'feather', wings: 'feather', feet: 'talons', legs: 'digi', gloves: true, socks: false, earTip: false, tailMark: 'none', face: 'mask', tummy: 'bib', cheekFluff: .3, chestFluff: .4 }, '#e23c3c #fff4e4 #2b6fd6 #f5c331 #f5c331 #2b1a22 #2b1a22', { c_wing: '#2b6fd6', c_wing2: '#f5c331', c_beak: '#3a3338', c_claw: '#3a3338' }),
  owl: sp('Owl', { ears: 'plume', muzzle: 'beak', nose: 'none', mouth: 'none', tail: 'feather', wings: 'feather', feet: 'talons', eyeShape: 'round', eyeSize: 1.35, pattern: 'flecks', gloves: false, socks: false, earTip: true, tailMark: 'none', face: 'full', muzzleLen: .7, chestFluff: 1, cheekFluff: .3 }, '#8a6242 #f1dfc0 #4f3524 #5f4029 #f1dfc0 #2b1a22 #f7a823', { c_wing: '#8a6242', c_wing2: '#4f3524', c_beak: '#e8a33a', c_claw: '#e8a33a' }),
};
const PART_KEYS = ['ears', 'muzzle', 'nose', 'mouth', 'tail', 'horns', 'wings', 'back', 'legs', 'feet', 'face', 'eyeMark', 'pattern', 'tailMark', 'tummy', 'gloves', 'socks', 'earTip', 'blaze', 'blush', 'freckles', 'whiskers', 'eyeShape', 'pupilShape',
  'earSize', 'earAngle', 'muzzleLen', 'muzzleW', 'cheek', 'cheekFluff', 'chestFluff', 'tailLen', 'tailW', 'eyeSize', 'eyeGap', 'eyeY', 'hornSize', 'wingSize'];
// what choosing a species changes; clothes, pose and style are left alone
export function speciesPatch(k) {
  const s = SPECIES[k], p = { species: k }; for (const q of PART_KEYS) p[q] = DEF[q];
  const [b, c, a, t, e, n, i] = s.cols;
  Object.assign(p, { gloves: false, socks: false, earTip: false, hair: s.parts.hair || 'none', bodyType: 'toony' }, s.parts, { c_base: b, c_second: c, c_accent: a, c_pattern: t, c_earIn: e, c_nose: n, c_irisL: i, c_irisR: i, c_brow: a === c || a === '#ffffff' ? t : a, c_wing: DEF.c_wing, c_wing2: DEF.c_wing2, c_horn: DEF.c_horn, c_claw: DEF.c_claw, c_hair: a, c_hair2: t }, s.more);
  return { ...bodyPatch(p.bodyType, false), ...p };
}
export function bodyPatch(k, face = true) {
  const p = { bodyType: k }; for (const [q, , , , d] of [...SLIDERS.build, ...SLIDERS.limbs]) p[q] = d;
  if (!face) return { ...p, ...BODY[k][1] };
  const { eyeSize, cheek, ...rest } = BODY[k][1]; return { ...p, ...rest };
}

// finished characters to start from
const fit = (label, sps, o) => ({ label, make: () => ({ ...DEF, ...speciesPatch(sps), ...o }) });
export const PRESETS = [
  fit('Marlowe', 'fox', { name: 'Marlowe', outer: 'bomber', top: 'tee', print: 'star', bottom: 'pants', pose: 'wave', mouth: 'open', hat: 'beanie', neckwear: 'none', c_hat1: '#f6c445', c_hat2: '#ffffff' }),
  fit('Juniper', 'deer', { name: 'Juniper', hat: 'flowers', bottom: 'maxi', top: 'crop', outer: 'cardigan', c_out1: '#7c9a5b', c_out2: '#5f7a44', c_top1: '#fff6e6', c_bot1: '#c65f46', pose: 'relaxed', look: 'plush', c_hat1: '#5f8a4c', c_hat2: '#ffd34f', c_hat3: '#ff8fa3', stage: '#f2b950' }),
  fit('Kestrel', 'dragon', { name: 'Kestrel', bodyType: 'buff', ...BODY.buff[1], outer: 'leather', bottom: 'pants', shoes: 'boots', c_out1: '#2b2530', c_out2: '#c9ccd4', c_out3: '#8b2f3b', c_bot1: '#3a3f55', c_shoe1: '#2b2530', c_shoe2: '#5a4c4c', pose: 'hips', neckwear: 'pendant', look: 'vinyl', stage: '#f08a4b' }),
  fit('Pip', 'mouse', { name: 'Pip', ...BODY.chibi[1], bodyType: 'chibi', hat: 'witch', outer: 'cape', c_hat1: '#4b3b78', c_hat2: '#f6c445', c_hat3: '#f6c445', c_out1: '#4b3b78', c_out2: '#f6c445', c_out3: '#e85d75', held: 'wand', pose: 'cheer', look: 'clay', stage: '#f7a6b4' }),
  fit('Biscuit', 'dog', { name: 'Biscuit', look: 'fluff', neckwear: 'bandana', c_neck1: '#2f7fd1', c_neck2: '#ffffff', pose: 'relaxed', stage: '#7cc6f2', extras: [] }),
  fit('Volt', 'cat', { name: 'Volt', hair: 'sidecut', c_base: '#2c2a3a', c_pattern: '#28d7c4', c_second: '#4b475f', c_accent: '#28d7c4', c_irisL: '#ff4d8d', c_irisR: '#28d7c4', c_hair: '#ff4d8d', c_hair2: '#ffd34f', c_brow: '#28d7c4', top: 'hoodie', print: 'bolt', c_top1: '#3b3f8f', c_top2: '#28d7c4', c_print: '#ffd34f', bottom: 'joggers', c_bot1: '#1c1b26', c_bot2: '#ff4d8d', hat: 'headphones', c_hat1: '#ffffff', c_hat2: '#ff4d8d', shoes: 'sneakers', pose: 'point', stage: '#ffd34f', mood: 'sly' }),
  fit('Tundra', 'husky', { name: 'Tundra', outer: 'puffer', c_out1: '#e5484d', c_out2: '#ffffff', bottom: 'joggers', c_bot1: '#39414f', c_bot2: '#ffffff', shoes: 'boots', c_shoe1: '#8a5a34', neckwear: 'scarf', c_neck1: '#ffffff', c_neck2: '#e5484d', pose: 'cheer', look: 'lowpoly', stage: '#a7dbe8' }),
  fit('Finley', 'shark', { name: 'Finley', bottom: 'trunks', c_bot1: '#ff7a59', c_bot2: '#fff1dc', pose: 'wave', look: 'toon', eyewear: 'none', hat: 'none', stage: '#f6d365' }),
  fit('Pocket', 'raccoon', { name: 'Pocket', look: 'voxel', mouth: 'smile', outer: 'raincoat', c_out1: '#f6c62f', c_out2: '#ffffff', c_out3: '#3a6ea5', bottom: 'pants', shoes: 'wellies', c_shoe1: '#e5484d', pose: 'wave', stage: '#7cc6f2' }),
];
