import { useState, useEffect } from 'react';
import type { 
  DocumentData, 
  QueryConstraint, 
  Unsubscribe 
} from 'firebase/firestore';
import { 
  collection, 
  query, 
  onSnapshot 
} from 'firebase/firestore';
import { db } from '../config/firebase';

const EMPTY_CONSTRAINTS: QueryConstraint[] = [];

export function useFirestore<T extends DocumentData>(
  collectionName: string,
  constraints: QueryConstraint[] = EMPTY_CONSTRAINTS
) {
  const [snapshotState, setSnapshotState] = useState<{
    queryKey: string;
    data: T[];
    error: Error | null;
  } | null>(null);
  const queryKey = JSON.stringify([collectionName, constraints]);

  useEffect(() => {
    const collectionRef = collection(db, collectionName);
    const q = query(collectionRef, ...constraints);

    const unsubscribe: Unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const documents = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as unknown as T[];
        setSnapshotState({ queryKey, data: documents, error: null });
      },
      (err) => {
        console.error(`Error in useFirestore for ${collectionName}:`, err);
        setSnapshotState(previous => ({
          queryKey,
          data: previous?.queryKey === queryKey ? previous.data : [],
          error: err
        }));
      }
    );

    return () => unsubscribe();
  }, [collectionName, constraints, queryKey]);

  return {
    data: snapshotState?.data ?? [],
    loading: snapshotState?.queryKey !== queryKey,
    error: snapshotState?.queryKey === queryKey ? snapshotState.error : null
  };
}
