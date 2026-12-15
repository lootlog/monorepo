type IndexedDbStoreOptions = {
  readonly database: string;
  readonly store: string;
  readonly version: number;
  readonly keyPath?: string;
};

const settle = <Result>(request: IDBRequest<Result>) =>
  new Promise<Result>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export const indexedDbStore = ({
  database,
  store,
  version,
  keyPath,
}: IndexedDbStoreOptions) => {
  let opened: Promise<IDBDatabase> | null = null;

  const open = () => {
    opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(database, version);

      request.onupgradeneeded = () => {
        const upgraded = request.result;

        if (upgraded.objectStoreNames.contains(store)) {
          upgraded.deleteObjectStore(store);
        }

        upgraded.createObjectStore(store, keyPath ? { keyPath } : undefined);
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    return opened;
  };

  return async <Result>(
    mode: IDBTransactionMode,
    request: (objectStore: IDBObjectStore) => IDBRequest<Result>,
  ) => {
    const connection = await open();

    return settle(
      request(connection.transaction(store, mode).objectStore(store)),
    );
  };
};
