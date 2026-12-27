// Lets our screens inside the app talk to the part that runs all the time.
const bridge = (() => { const to = document.documentElement.dataset.for; return { call: (name, ...args) => browser.runtime.sendMessage({ ask: to, name, args }), on: run => browser.runtime.onMessage.addListener(m => { if (m?.to === to) run(m.name, m.data); }) }; })();
