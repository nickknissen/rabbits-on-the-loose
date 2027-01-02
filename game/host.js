// What the site around the game decides. A site with the game inside it serves its own copy of this file,
// and can serve its own home/ in place of the made-up one.
globalThis.rabbitHost = {
  // Goes into the names under which stars and finds are saved in the browser.
  account:'guest',
  // version:'…' is shown on the start screen: the commit of the game's repository that the site serves.
  // exit:{href, label} shows a link away from the game on the start screen.
  // flight:true lets the rabbit fly after a double jump.
  // editor opens the world editor at ?editor. Its notes become issues in the public repository at `repository`, with
  // links to the game at `site`. They say where things are, so a site with a home of its own should leave it out.
  editor:{repository:'https://github.com/nickknissen/rabbits-on-the-loose',site:'https://nickknissen.github.io/rabbits-on-the-loose/'},
  // joinParty(onArrive, onPresence) lets players meet. It returns {share(state), others()}; index.html shows their use.
  // `others` gives what each player shared last, with an `id` and a `name`. It should pass on fields it does not know,
  // and has to pass on all of `car` for a rabbit that drives to be seen in its car. The game checks `car` itself.
};
