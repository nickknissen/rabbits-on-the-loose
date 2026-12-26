// What the site around the game decides. A site with the game inside it serves its own copy of this file,
// and can serve its own home/ in place of the made-up one.
globalThis.rabbitHost = {
  // Goes into the names under which stars and finds are saved in the browser.
  account:'guest',
  // version:'…' is shown on the start screen: the commit of the game's repository that the site serves.
  // exit:{href, label} shows a link away from the game on the start screen.
  // flight:true lets the rabbit fly after a double jump.
  // joinParty(onArrive, onPresence) lets players meet. It returns {share(state), others()}; index.html shows their use.
};
