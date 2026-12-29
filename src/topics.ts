const topicNames = [
  'Daily Routine',
  'Celebrations',
  'Relationships and Friends',
  'Animals and Pets',
  'Fashion',
  'Weather and Climate',
  'Transport and Traffic',
  'Nature',
  'Shopping',
  'Technology',
  'Sports and Travel',
  'Films',
  'Music',
  'Work',
  'Hobbies',
  'Exams',
  'Family',
  'Food',
  'Education',
  'Environment',
  'Society',
  'Globalization',
  'Health',
  'Crime and Punishment',
  'Outer Space',
  'Art',
];

export const topics = topicNames.map((name) => ({
  id: name.toLowerCase().replaceAll(' ', '-'),
  name: name === 'Work' ? 'Work and Business' : name,
}));

export function findTopic(id: string | undefined) {
  return topics.find((topic) => topic.id === id);
}
