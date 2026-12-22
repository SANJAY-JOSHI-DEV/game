// The people a player can be. Order is part of saved games: only ever add at the end.
export const PEOPLE = [
  ['male_adult_04', 'm', 'Street hoodie'], ['male_adult_15', 'm', 'White kurta'], ['male_adult_12', 'm', 'Denim jacket'], ['male_adult_09', 'm', 'Black tee'], ['male_adult_10', 'm', 'Track jacket'], ['male_adult_17', 'm', 'Colour hoodie'],
  ['male_adult_07', 'm', 'Blazer'], ['male_adult_06', 'm', 'Red pullover'], ['business_male_02', 'm', 'Suit'], ['construction_male_01', 'm', 'Builder'], ['wood_male_01', 'm', 'Woodworker'],
  ['female_adult_08', 'f', 'Grey tee'], ['female_adult_07', 'f', 'Brown jacket'], ['female_adult_04', 'f', 'Field jacket'], ['female_adult_12', 'f', 'Zip hoodie'], ['female_adult_05', 'f', 'Vest'], ['female_adult_01', 'f', 'Pink shirt'], ['female_adult_13', 'f', 'Grey jacket'], ['female_adult_17', 'f', 'Green top'], ['sports_female_02', 'f', 'Training'],
].map(([file, sex, label]) => ({ file, sex, label }));
