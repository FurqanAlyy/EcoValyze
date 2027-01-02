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

// Folders and files in memory, in place of the phone's storage.
jest.mock('expo-file-system', () => {
  const entries = new Map();
  const join = (parts) => parts.map((part) => part.uri ?? part).join('/');
  const remove = (uri) => {
    for (const key of [...entries.keys()]) {
      if (key === uri || key.startsWith(`${uri}/`)) entries.delete(key);
    }
  };
  class Entry {
    constructor(...parts) {
      this.uri = join(parts);
      this.name = this.uri.split('/').pop();
    }
    get exists() {
      return [...entries.keys()].some(
        (key) => key === this.uri || key.startsWith(`${this.uri}/`),
      );
    }
  }
  class Directory extends Entry {
    create() {
      entries.set(this.uri, null);
    }
    delete() {
      remove(this.uri);
    }
  }
  class File extends Entry {
    textSync() {
      return entries.get(this.uri);
    }
    writeSync(content) {
      entries.set(this.uri, content);
    }
    copySync(target) {
      entries.set(target.uri, `copy of ${this.uri}`);
    }
  }
  return { Directory, File, Paths: { cache: 'cache', document: 'document' } };
});
