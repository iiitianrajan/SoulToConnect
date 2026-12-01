export const emptyBirthPerson = (gender = 'Male') => ({
  name: '', gender, date: '', time: '', placeQuery: '', location: null,
});

export const isBirthPersonComplete = (person) => Boolean(
  person.name.trim() && person.date && person.time && person.location,
);
