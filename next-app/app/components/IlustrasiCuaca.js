import { svgKondisi } from '../../lib/siaga';

export default function IlustrasiCuaca({ k }) {
  return (
    <svg viewBox="0 0 96 96" className="pc-svg" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svgKondisi(k) }} />
  );
}
