import { createRoot } from 'react-dom/client';
import './tailwind.css';
import { Carousel, ImageSlide } from '../src/index';
import { cards, hero, images } from './data';

const h2 = 'mb-2 text-xl font-semibold';

createRoot(document.getElementById('root')!).render(
  <main className="font-sans">
    <section className="p-4">
      <h2 className={h2}>Hero</h2>
      <Carousel
        className="h-80"
        classNames={{ dots: 'hidden lg:flex' }}
        autoplay={{ delay: 5000, reducedMotion: 'allow', pauseButton: true }}
        duration={800}
        effect="slide"
        reducedMotion={false}
        slides={hero}
      />
    </section>
    <section className="p-4">
      <h2 className={h2}>Gallery (fade)</h2>
      <Carousel effect="fade" className="h-64" slides={hero} autoplay={{ delay: 2500, pauseButton: true }} duration={1000} reducedMotion={false} />
    </section>
    <section className="p-4">
      <h2 className={h2}>No loop</h2>
      <Carousel loop={false} className="h-48" slides={hero} />
    </section>
    <section className="p-4">
      <h2 className={h2}>Custom slides</h2>
      <Carousel
        className="h-48"
        slides={['One', 'Two', 'Three']}
        renderSlide={(t) => <div className="grid h-full place-items-center bg-slate-800 text-3xl text-white">{t}</div>}
      />
    </section>
    <section className="p-4">
      <h2 className={h2}>Cards</h2>
      <Carousel className="h-48 [--rcs-per-view:1.2] md:[--rcs-per-view:3] [--rcs-gap:1rem]" slides={cards}>
        <ImageSlide src={images[0]} alt="Card 5" heading="Card 5" />
      </Carousel>
    </section>
    <section className="p-4">
      <h2 className={h2}>Full screen</h2>
      <Carousel className="h-dvh">
        {images.map((src, i) => (
          <ImageSlide key={src} src={src} alt={`Screen ${i + 1}`} />
        ))}
      </Carousel>
    </section>
  </main>,
);
