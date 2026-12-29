import one from './img/1.svg';
import two from './img/2.svg';
import three from './img/3.svg';
import four from './img/4.svg';

export const images = [one, two, three, four];

export const hero = images.map((src, i) => ({
  src,
  alt: `Slide ${i + 1}`,
  heading: `Heading ${i + 1}`,
  text: 'A short caption under the heading.',
}));

export const cards = images.map((src, i) => ({ src, alt: `Card ${i + 1}`, heading: `Card ${i + 1}` }));
