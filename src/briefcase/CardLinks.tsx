import { createPortal } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Object3D } from 'three';
import data from './animations.json';
import { inert } from './inert';
import { links } from './pages';

/** The card is laid out at ten pixels to the millimetre. */
const [width, height] = data.card.size_m.map((metres) => metres * 10000);

/** Real links over the lines printed on the business card. */
export function CardLinks({ scene }: { scene: Object3D }) {
  return createPortal(
    <Html transform distanceFactor={400 / 10000} zIndexRange={[5, 0]} pointerEvents="none">
      <nav className="card-links" aria-label="Contact" style={{ width, height }}>
        {['LinkedIn', 'Email', 'GitHub'].map((printed) => {
          const link = links.find((l) => l.platform === printed);
          return (
            link && (
              <a key={printed} href={link.href} target="_blank" rel="noreferrer" {...inert}>
                {printed}
              </a>
            )
          );
        })}
      </nav>
    </Html>,
    scene.getObjectByName(data.card.anchor)!,
  );
}
