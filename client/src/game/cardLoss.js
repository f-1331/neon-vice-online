// Shapes whose only copy is on the graphics card (see Bucket.geometry), in the order they were built
const onCardOnly = (group) => {
  const found = new Set();
  group.traverse((o) => {
    if (o.geometry?.userData.letGo && !o.userData.packed) found.add(o.geometry);
  });
  return [...found];
};

// Gives a city whose shapes went with the graphics card those of its twin, a second city built the same way
export function refill(city, twin) {
  const fresh = onCardOnly(twin);
  const lost = onCardOnly(city);
  if (lost.length !== fresh.length) throw new Error(`The twin city has ${fresh.length} shapes, not ${lost.length}`);
  lost.forEach((g, i) => {
    for (const name of Object.keys(g.attributes)) g.attributes[name].array = fresh[i].attributes[name].array;
    g.index.array = fresh[i].index.array;
  });
  city.traverse((o) => o.userData.packed?.drop()); // made again from their lists when next seen
}
