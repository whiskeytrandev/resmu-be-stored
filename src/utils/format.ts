export const toDate = (date?: string | Date) => {
  return date ? (typeof date === 'string' ? new Date(date) : date) : new Date();
};
