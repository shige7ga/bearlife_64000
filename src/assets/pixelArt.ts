import title from './forest-bear.svg'
import sleepingCub from './sleeping-cub.svg'
import newborn from './bears/newborn.svg'
import family from './bears/family.svg'
import young from './bears/young.svg'
import adult from './bears/adult.svg'
import birthDen from './scenes/birth-den.svg'
import spring from './scenes/spring.svg'
import summer from './scenes/summer.svg'
import courtship from './scenes/courtship.svg'
import autumn from './scenes/autumn.svg'
import winter from './scenes/winter.svg'
import care from './scenes/care.svg'
import zoo from './scenes/zoo.svg'
import acorn from './icons/acorn.svg'
import ant from './icons/ant.svg'
import nursing from './icons/nursing.svg'
import den from './icons/den.svg'
import research from './icons/research.svg'

// 同じ区分では1ドットの比率を揃え、風景とクマを重ねても粒度を保つ。
const bearSize = { width: 32, height: 22 }
const sceneSize = { width: 80, height: 32 }
const iconSize = { width: 16, height: 16 }

export const pixelArt = {
  title: { src: title, width: 264, height: 100 },
  sleepingCub: { src: sleepingCub, width: 144, height: 66 },
  newborn: { src: newborn, ...bearSize },
  family: { src: family, ...bearSize },
  young: { src: young, ...bearSize },
  adult: { src: adult, ...bearSize },
  birthDen: { src: birthDen, ...sceneSize },
  spring: { src: spring, ...sceneSize },
  summer: { src: summer, ...sceneSize },
  courtship: { src: courtship, ...sceneSize },
  autumn: { src: autumn, ...sceneSize },
  winter: { src: winter, ...sceneSize },
  care: { src: care, ...sceneSize },
  zoo: { src: zoo, ...sceneSize },
  acorn: { src: acorn, ...iconSize },
  ant: { src: ant, ...iconSize },
  nursing: { src: nursing, ...iconSize },
  den: { src: den, ...iconSize },
  research: { src: research, ...iconSize },
}

export type PixelArtId = keyof typeof pixelArt
