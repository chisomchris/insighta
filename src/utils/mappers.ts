export const formatProfileResponse = (profile: any) => {
  return {
    id: profile.id,
    name: profile.name,
    gender: profile.gender,
    gender_probability: profile.genderProbability,
    age: profile.age,
    age_group: profile.ageGroup,
    country_id: profile.countryId,
    country_name: profile.countryName,
    country_probability: profile.countryProbability,
    created_at: profile.createdAt,
  };
};
