export const getAgeGroup = (age: number): string => {
  if (age < 13) return "child";
  if (age < 20) return "teenager";
  if (age < 65) return "adult";
  return "senior";
};