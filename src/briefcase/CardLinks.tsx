import { useCallback, useRef } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Object3D } from 'three';
import data from './animations.json';
import { inert } from './inert';
import { links } from './pages';
import { atCorner, pin } from './pin';

/** The card is laid out at ten pixels to the millimetre. */
const [width, height] = data.card.size_m.map((metres) => metres * 10000);

/** Real links over the lines printed on the business card. */
export function CardLinks({ scene }: { scene: Object3D }) {
  const nav = useRef<HTMLElement>(null);
  const invalidate = useThree((three) => three.invalidate);
  // The scene is at rest by now, so it has to be asked for the frame that puts the links in place
  const mount = useCallback(
    (element: HTMLElement | null) => {
      nav.current = element;
      if (element) invalidate();
    },
    [invalidate],
  );
  const face = scene.getObjectByName(data.card.anchor)!;
  // Follows the card as it leans
  useFrame(({ camera, size }) => {
    if (nav.current) pin(nav.current, face, data.card.size_m, { width, height }, camera, size);
  });

  return createPortal(
    <Html calculatePosition={atCorner} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <nav ref={mount} className="card-links" aria-label="Contact" style={{ width, height }}>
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
    face,
  );
}
