import one from "../image/1.png";
import two from "../image/2.png";
import three from "../image/3.png";
import four from "../image/4.png";
import five from "../image/5.png";
import six from "../image/6.png";
export const cardArt = [one, two, three, four, five, six];
export const cardImage = (index = 1) => cardArt[index - 1] || cardArt[0];
