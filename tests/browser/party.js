// A host.js whose joinParty lets the windows of one browser meet, for the tests and scripts/play_together.py.
// As on a real site, a state travels as text, at most every 66 milliseconds. `?name=` in the address is the player's.
globalThis.rabbitHost = {
  account:'guest',
  async joinParty(onArrive, onPresence) {
    const id = crypto.randomUUID(), name = new URLSearchParams(location.search).get('name') || 'Kanin ' + id.slice(0,2);
    const channel = new BroadcastChannel('party'), players = new Map();
    let shared = 0;
    const tell = message => channel.postMessage(JSON.stringify({id,name,...message}));
    const present = () => onPresence([...players.values()].map(player => player.name));
    channel.onmessage = ({data}) => {
      const {id:from,name:called,hello,bye,state} = JSON.parse(data), known = players.get(from);
      if (bye) players.delete(from);
      else {
        if (state && !known?.state) onArrive(called);
        players.set(from,{name:called,state});
        if (hello) tell({state:null});
      }
      if (bye || !known) present();
    };
    tell({hello:true});
    addEventListener('pagehide',() => tell({bye:true}));
    return {
      share(state) {
        if (state && performance.now()-shared<66) return;
        shared = performance.now();
        tell({state});
      },
      others: () => [...players].filter(([,{state}]) => state).map(([id,{name,state}]) => ({...state,id,name})),
    };
  },
};
