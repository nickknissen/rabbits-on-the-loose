// What the rabbits can wear and the rules for buying it. A plain script: index.html uses these names directly.
// Carrots from finished levels go into a purse that the two rabbits share, and so do the clothes they buy.
// Each wears one hat and one scarf at most. The shapes are in styles.js, by the same keys.
const wearables = [
  {key:'party', kind:'hat', name:'Festhat', price:5, colors:['#ff5fa2','#ffd84a']},
  {key:'bobble', kind:'hat', name:'Hue med kvast', price:12, colors:['#2f9e9a','#fff4dc']},
  {key:'straw', kind:'hat', name:'Stråhat', price:20, colors:['#efc65a','#d8413a']},
  {key:'top', kind:'hat', name:'Høj hat', price:35, colors:['#3b3550','#e0483e']},
  {key:'wizard', kind:'hat', name:'Troldmands\u00adhat', price:50, colors:['#6a3fb5','#ffd84a']},
  {key:'red', kind:'scarf', name:'Rødt tørklæde', price:8, colors:['#e0483e']},
  {key:'striped', kind:'scarf', name:'Stribet tørklæde', price:15, colors:['#2f7fd0','#fff4dc']},
  {key:'rainbow', kind:'scarf', name:'Regnbue\u00adtørklæde', price:25,
    colors:['#e8453c','#ff9a2e','#ffdc45','#4fb84f','#3a8be0','#8a55c8']},
];
const wearable = key => wearables.find(item => item.key === key);

// What a finished level pays, each time. Hide-and-seek has no carrots, so finding the rabbit pays instead.
// A won race pays the carrots it took to win it.
const carrotsFor = stage => stage.hides ? 3 : stage.race ? Math.ceil(stage.points.length/2) : stage.points.length;
// What the levels finished before there was a purse would have paid. `finished` has rows by style and level.
const carrotsSoFar = finished => Object.entries(finished).reduce((sum,[style,rows]) =>
  sum+Object.keys(rows).reduce((part,i) => part+carrotsFor(levelSets[style][i]),0),0);

// The wardrobe from a save, or a new one with `carrots` in the purse. Anything odd in a save is left out.
function openWardrobe(saved, carrots = 0) {
  const known = Number.isInteger(saved?.carrots) && saved.carrots>=0;
  const owned = wearables.map(item => item.key).filter(key => Array.isArray(saved?.owned) && saved.owned.includes(key));
  const worn = {};
  for (const name of ['Snefnug','Stormy']) {
    worn[name] = {};
    for (const kind of ['hat','scarf']) {
      const key = saved?.worn?.[name]?.[kind];
      if (owned.includes(key) && wearable(key).kind === kind) worn[name][kind] = key;
    }
  }
  return {carrots:known ? saved.carrots : carrots, owned, worn};
}

// Takes the price from the purse. False if it is owned already or costs too much.
function buyWearable(closet, key) {
  const item = wearable(key);
  if (!item || closet.owned.includes(key) || closet.carrots<item.price) return false;
  closet.carrots -= item.price;
  closet.owned.push(key);
  return true;
}
// Puts on something owned in place of any other of its kind, or takes it off again.
function toggleWearable(closet, name, key) {
  if (!closet.owned.includes(key)) return false;
  const {kind} = wearable(key), worn = closet.worn[name];
  if (worn[kind] === key) delete worn[kind];
  else worn[kind] = key;
  return true;
}
