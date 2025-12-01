import fs from 'fs';

export const readFile = (path: string) => {
  return fs.readFileSync(path, 'utf8');
};

export const writeFile = (path: string, content: string) => {
  return fs.writeFileSync(path, content);
};

export const deleteFile = (path: string) => {
  return fs.unlinkSync(path);
};
