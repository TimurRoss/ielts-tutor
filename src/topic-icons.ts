import type { ImageSourcePropType } from 'react-native';
import palette from '../assets/library/icon-palette.json';

export const topicIcons: Record<string, { source: ImageSourcePropType; width: number; height: number; background: string }> = {
  environment: { source: require('../assets/library/environment.png'), width: 16.5, height: 16.5, background: '#E4F4EC' },
  education: { source: require('../assets/library/education.png'), width: 22, height: 19.25, background: '#E8F0FE' },
  technology: { source: require('../assets/library/technology.png'), width: 19.25, height: 19.25, background: '#FEF3C7' },
  health: { source: require('../assets/library/health.png'), width: 19.26, height: 16.5, background: '#FEE4E2' },
  work: { source: require('../assets/library/work.png'), width: 17.88, height: 16.5, background: '#E8F0FE' },
  society: { source: require('../assets/library/society.png'), width: 20.63, height: 15.15, background: '#E4F4EC' },
  'daily-routine': { source: require('../assets/library/daily-routine.png'), ...palette['daily-routine'] },
  'celebrations': { source: require('../assets/library/celebrations.png'), ...palette['celebrations'] },
  'relationships-and-friends': { source: require('../assets/library/relationships-and-friends.png'), ...palette['relationships-and-friends'] },
  'animals-and-pets': { source: require('../assets/library/animals-and-pets.png'), ...palette['animals-and-pets'] },
  'fashion': { source: require('../assets/library/fashion.png'), ...palette['fashion'] },
  'weather-and-climate': { source: require('../assets/library/weather-and-climate.png'), ...palette['weather-and-climate'] },
  'transport-and-traffic': { source: require('../assets/library/transport-and-traffic.png'), ...palette['transport-and-traffic'] },
  'nature': { source: require('../assets/library/nature.png'), ...palette['nature'] },
  'shopping': { source: require('../assets/library/shopping.png'), ...palette['shopping'] },
  'sports-and-travel': { source: require('../assets/library/sports-and-travel.png'), ...palette['sports-and-travel'] },
  'films': { source: require('../assets/library/films.png'), ...palette['films'] },
  'music': { source: require('../assets/library/music.png'), ...palette['music'] },
  'hobbies': { source: require('../assets/library/hobbies.png'), ...palette['hobbies'] },
  'exams': { source: require('../assets/library/exams.png'), ...palette['exams'] },
  'family': { source: require('../assets/library/family.png'), ...palette['family'] },
  'food': { source: require('../assets/library/food.png'), ...palette['food'] },
  'globalization': { source: require('../assets/library/globalization.png'), ...palette['globalization'] },
  'crime-and-punishment': { source: require('../assets/library/crime-and-punishment.png'), ...palette['crime-and-punishment'] },
  'outer-space': { source: require('../assets/library/outer-space.png'), ...palette['outer-space'] },
  'art': { source: require('../assets/library/art.png'), ...palette['art'] },
};

export const customTopicIcon = {
  source: require('../assets/library/custom-folder.png'),
  ...palette['custom-folder'],
};
