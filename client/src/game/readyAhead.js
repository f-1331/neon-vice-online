// Makes what the game needs while the player is still in the menu, a few milliseconds at a time.
// The game itself makes whatever there was no time for.
import { drawCity } from './ViceCityWorld';
import { drawBeach } from './BeachLife';
import { shapeFarCars } from './FarCars';
import { prebuildStreetPeople } from './CharacterMesh';

function* everything() {
  yield* drawCity.ahead();
  yield* drawBeach.ahead();
  yield* shapeFarCars();
  yield* prebuildStreetPeople();
}

// Returns the function that stops it
export function getReadyAhead() {
  const work = everything();
  const idle = window.requestIdleCallback;
  let next;
  const wait = () => {
    next = idle ? idle(step, { timeout: 150 }) : setTimeout(step, 30);
  };
  const step = (deadline) => {
    const until = performance.now() + (idle ? Math.max(8, deadline.timeRemaining()) : 12);
    do {
      if (work.next().done) return;
    } while (performance.now() < until);
    wait();
  };
  wait();
  return () => (idle ? window.cancelIdleCallback(next) : clearTimeout(next));
}
