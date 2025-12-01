type Factory<T> = {
  production: T;
  development: T;
};
export const factory = <T>(factory: Factory<T>) => {
  if (process.env.NODE_ENV === 'production') {
    return factory.production;
  }
  return factory.development;
};
