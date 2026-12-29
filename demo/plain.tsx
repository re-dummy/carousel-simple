import { createRoot } from 'react-dom/client';
import '../dist/styles.css';
import { Carousel } from '../src/index';
import { cards, hero } from './data';

createRoot(document.getElementById('root')!).render(
  <>
    <div className="pad">
      <h2>Hero</h2>
      <Carousel className="hero" autoplay reducedMotion={false} slides={hero} />
    </div>
    <div className="pad">
      <h2>Cards</h2>
      <Carousel perView={3} gap="1rem" slides={cards} style={{ height: '12rem' }} />
    </div>
  </>,
);
