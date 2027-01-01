import { Component } from 'react';
import type { ReactNode } from 'react';

/** The earlier bento grid, which needs no 3D. The query tells the time machine and analytics why someone is there. */
const FLAT_SITE = `${import.meta.env.BASE_URL}bento/?from=no-3d`;

/** Goes straight to the bento grid if the 3D page can't be shown: no WebGL, or a download that failed. */
export class Fallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // Takes this page's place in the history, so that the back button doesn't lead to it again
    location.replace(FLAT_SITE);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
