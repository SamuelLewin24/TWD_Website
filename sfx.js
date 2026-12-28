// Put audio files in a "sounds" folder, then fill in the paths. Blank = silent.
// e.g.  click: "sounds/click.mp3",
const SOUNDS = {
  // one-shots
  powerOn: "", powerOff: "", noSignal: "", initializing: "",
  type: "", click: "", success: "", error: "", newMail: "",
  // loops
  hum: "", download: "",
};
const VOLUME = { hum: 0.15, type: 0.25 };  // anything not listed plays at 0.5

const loops = {};
let lastType = 0;
function makeSound(name) {
  const a = new Audio(SOUNDS[name]);
  a.volume = VOLUME[name] ?? 0.5;
  return a;
}
function sfx(name) {
  if (!SOUNDS[name]) return;
  if (name === "type") {  // don't stack a sound on every single letter
    if (Date.now() - lastType < 60) return;
    lastType = Date.now();
  }
  makeSound(name).play().catch(() => {});
}
function sfxLoop(name) {
  if (!SOUNDS[name] || loops[name]) return;
  loops[name] = makeSound(name);
  loops[name].loop = true;
  loops[name].play().catch(() => {});
}
function sfxStop(name) {
  loops[name]?.pause();
  delete loops[name];
}
// Browsers block audio until the player interacts, so restart blocked loops then.
for (const event of ["pointerdown", "keydown"])
  addEventListener(event, () => Object.values(loops).forEach(a => a.paused && a.play().catch(() => {})));
addEventListener("click", e => { if (e.target.closest("button,a")) sfx("click"); }, true);
