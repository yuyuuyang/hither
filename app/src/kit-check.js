// Proves that three.js and every papercraft kit module resolve and get bundled.
// Nothing here draws anything; it only checks the imports exist.
import * as THREE from 'three';
import * as paperkit2d from './lib/papercraft/paperkit-2d.js';
import * as paperkit3d from './lib/papercraft/paperkit-3d.js';
import * as paperMotion from './lib/papercraft/paper-motion.js';
import * as paperLife from './lib/papercraft/paper-life.js';
import * as paperSound from './lib/papercraft/paper-sound.js';
import * as paperMusic from './lib/papercraft/paper-music.js';

export function kitCheck() {
  const modules = { paperkit2d, paperkit3d, paperMotion, paperLife, paperSound, paperMusic };
  const counts = Object.fromEntries(Object.entries(modules).map(([k, m]) => [k, Object.keys(m).length]));
  const ok = THREE.REVISION === '187' && Object.values(counts).every((n) => n > 0);
  return { ok, threeRevision: THREE.REVISION, exports: counts };
}
