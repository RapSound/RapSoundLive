# Connecter RapSound LIVE CONTROL au Mode Studio

Le studio et le plateau public **lisent** les données du direct ; ils n'écrivent jamais dans le tournoi.

- Studio : `index.html` (ou `#studio`)
- Plateau public : `index.html#plateau` — `?obs=1` masque les boutons, `?ws=wss://serveur/flux` ajoute une source WebSocket.

## Envoyer des données

Même appareil / même origine :

```js
const bus = new BroadcastChannel("rapsound-live");
bus.postMessage({ type: "rapsound:data", payload: {
  live: true,
  artistA: { name: "…", info: "…", portrait: "https://…", votes: 120 },
  artistB: { name: "…", votes: 98 },
  voteOpen: true, timer: 60, duels: 3,
  ranking: [{ name: "…", score: 900 }],     // top5 déduit si absent
  winner: { name: "", portrait: "", percent: 0, label: "VICTOIRE" },
  chat: [{ user: "…", text: "…" }],
  notification: "…"
}});
bus.postMessage({ type: "rapsound:scene", scene: "vote" });
bus.postMessage({ type: "rapsound:event", name: "tie" });
```

Scènes : `intro, participants, duel, vote, winner, ranking, top5, outro` (ou l'identifiant d'une scène créée).
Événements audio : `artist, voteStart, voteEnd, tie, victory, ranking, top5`.
Les messages partiels sont acceptés. Les pourcentages sont calculés à partir des votes s'ils sont absents.

Autres voies : `window.RapSoundLive.update(payload) / .scene(key) / .event(name)`, `postMessage` de même origine,
ou les mêmes objets JSON envoyés sur le WebSocket.

À leur ouverture, le studio et le plateau émettent `{ type: "rapsound:hello" }` : répondez en renvoyant l'état complet et la scène courante.

Envoyez `live: false` à la fin du direct : une publication différée est alors mise en ligne.

## Limite actuelle

Projets, médias et publications sont stockés dans le navigateur (IndexedDB). La publication atteint le plateau public
ouvert **dans le même navigateur et sur la même origine**. Pour un plateau sur un autre appareil, il faut un serveur
de stockage (ou exporter le projet puis l'importer et le publier sur la machine de diffusion).
Le WebSocket ne transporte que les données, les scènes et les événements, pas le projet.

## Fichier de projet (.rapsound.zip)

- `project.json` : `{ format, project, assets }` — scènes, calques, animations, images clés, transitions, pistes audio, thème, variables.
- `media/` : images, vidéos, sons et polices, listés dans `assets` (identifiant → fichier et type).
- Une variable est un élément avec `varName` ; `varValue` contient son remplacement.
