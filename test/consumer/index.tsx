// Typechecks the built declarations as a consumer would (skipLibCheck: false). Run by check:pkg after the build.
import { Carousel, type CarouselProps, ImageSlide } from '@re-dummy/carousel-simple';

const props: CarouselProps = { slides: [{ src: '/a.png', alt: 'A' }], autoplay: true };
export const app = (
  <Carousel {...props} labels={{ carousel: 'Hero' }} autoplay={{ delay: 3000, pauseButton: true, reducedMotion: 'on-demand' }}>
    <ImageSlide src="/b.png" alt="B" heading="Title" />
  </Carousel>
);
