jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

// Keeps saved values in memory, in place of the phone's secure storage.
jest.mock('expo-secure-store', () => {
  const values = new Map();
  return {
    getItemAsync: jest.fn(async (key) => values.get(key) ?? null),
    setItemAsync: jest.fn(async (key, value) => void values.set(key, value)),
    deleteItemAsync: jest.fn(async (key) => void values.delete(key)),
  };
});

// A list of folder names in place of the phone's cache.
jest.mock('expo-file-system', () => {
  const folders = new Set();
  class Directory {
    constructor(_parent, name) {
      this.name = name;
    }
    get exists() {
      return folders.has(this.name);
    }
    create() {
      folders.add(this.name);
    }
    delete() {
      folders.delete(this.name);
    }
  }
  return { Directory, Paths: { cache: 'cache' } };
});
