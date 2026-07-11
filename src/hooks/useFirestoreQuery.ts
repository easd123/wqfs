import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, Query } from 'firebase/firestore';

export function useFirestoreQuery<T>(q: Query | null): T[] {
  const [data, setData] = useState<T[]>([]);

  useEffect(() => {
    if (!q) {
      setData([]);
      return;
    }
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setData(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as T)));
    });
    return () => unsubscribe();
  }, [q]);

  return data;
}
