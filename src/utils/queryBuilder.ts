import stringify from 'fast-json-stable-stringify';
import type { Prisma } from '../generated/prisma/client';
type ProfileSortKey = keyof Prisma.ProfileOrderByWithRelationInput;
export const buildPrismaQuery = (query: any) => {
  const where: Prisma.ProfileWhereInput = {};

  if (query.gender) {
    where.gender =
      typeof query.gender === 'string' ? query.gender : { in: query.gender };
  }

  if (query.age_group) {
    where.ageGroup =
      typeof query.age_group === 'string'
        ? query.age_group
        : { in: query.age_group };
  }

  if (query.age) {
    if (Array.isArray(query.age)) {
      where.age = {
        in: query.age.map((a: string | number) => parseInt(a as string)),
      };
    } else if (typeof query.age === 'string' && query.age.includes(',')) {
      where.age = {
        in: query.age.split(',').map((a) => parseInt(a.trim())),
      };
    } else {
      where.age = parseInt(query.age);
    }
  }

  const countryInput = query.country_ids || query.country_id;
  if (countryInput) {
    if (Array.isArray(countryInput)) {
      where.countryId = {
        in: countryInput.map((c: string) => c.toUpperCase()),
      };
    } else if (typeof countryInput === 'string') {
      if (countryInput.includes(',')) {
        where.countryId = {
          in: countryInput.split(',').map((c) => c.trim().toUpperCase()),
        };
      } else {
        where.countryId = countryInput.toUpperCase();
      }
    }
  }

  // 2. Text & Partial Match Filters
  if (query.name) {
    where.name = { contains: query.name, mode: 'insensitive' };
  }

  if (query.country_name) {
    where.countryName = { contains: query.country_name, mode: 'insensitive' };
  }

  if (query.min_age || query.max_age) {
    // We use spread here to merge with the exact age filter if both are somehow provided
    where.age = {
      ...(typeof where.age === 'object' ? where.age : {}),
      ...(query.min_age && { gte: parseInt(query.min_age) }),
      ...(query.max_age && { lte: parseInt(query.max_age) }),
    };
  }

  const sortMap: Record<string, keyof Prisma.ProfileOrderByWithRelationInput> =
    {
      age: 'age',
      name: 'name',
      country_id: 'countryId',
      country_name: 'countryName',
      gender_probability: 'genderProbability',
      country_probability: 'countryProbability',
      created_at: 'createdAt',
    };

  const sortBy = (
    query.sort_by && sortMap[query.sort_by]
      ? sortMap[query.sort_by]
      : 'createdAt'
  ) as ProfileSortKey;
  const sortOrder = query.order === 'asc' ? 'asc' : 'desc';
  const orderBy: Prisma.ProfileOrderByWithRelationInput = {
    [sortBy]: sortOrder,
  };

  return { where, orderBy };
};

export const normalizeQuery = (params: {
  where: any;
  orderBy: any;
  page?: number;
  limit?: number;
}): string => {
  const { where, orderBy, page, limit } = params;

  const sortedWhereKeys = Object.keys(where).sort();
  const canonicalWhere = {};
  for (const key of sortedWhereKeys) {
    const value = where[key];
    if (value && typeof value === 'object' && value.in) {
      canonicalWhere[key] = { in: [...value.in].sort() };
    } else {
      canonicalWhere[key] = value;
    }
  }

  const canonicalObject = {
    where: canonicalWhere,
    orderBy: orderBy || {},
    page: page || 1,
    limit: limit || 10,
  };

  return stringify(canonicalObject);
};
