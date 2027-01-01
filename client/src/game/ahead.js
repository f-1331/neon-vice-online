// A long job cut into steps, begun in the menu and finished by the game: `job` is a generator function
// that returns what it made. Whoever goes on with it starts where the last one stopped.
export function startedAhead(job) {
  let running = null;
  let made = null;
  function* ahead() {
    while (!made) {
      const steps = running || job();
      running = null; // a step that fails must not leave half the work behind
      const { done, value } = steps.next();
      if (done) made = value;
      else running = steps;
      yield;
    }
  }
  // what it made, finished now if need be; the next caller gets a new one
  const take = () => {
    for (const _ of ahead());
    const result = made;
    made = null;
    return result;
  };
  return { ahead, take };
}
