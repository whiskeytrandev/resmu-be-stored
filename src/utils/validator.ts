import { toDate } from './format';

export const validateDateOfBirth = (dateOfBirth: string | Date) => {
  const today = new Date();
  const age = today.getFullYear() - toDate(dateOfBirth).getFullYear();
  return age >= 16;
};
