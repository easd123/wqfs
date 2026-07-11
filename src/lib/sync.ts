import { collection, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db as firestoreDb, auth } from './firebase';
import { db as dexieDb } from './db';

const COLLECTIONS = [
  'users',
  'friendRequests',
  'friends',
  'servers',
  'serverMembers',
  'channels',
  'messages',
  'activeCalls'
];

export function startSync() {
  const unsubscribes: (() => void)[] = [];

  COLLECTIONS.forEach(colName => {
    const colRef = collection(firestoreDb, colName);
    const unsub = onSnapshot(colRef, (snapshot) => {
      snapshot.docChanges().forEach(async (change) => {
        const data = change.doc.data();
        const id = change.doc.id;
        
        try {
          if (change.type === 'added' || change.type === 'modified') {
            const parsedData = { ...data };
            // Parse numeric IDs if necessary (for friendRequests, friends, serverMembers)
            if (['friendRequests', 'friends', 'serverMembers'].includes(colName)) {
               parsedData.id = parseInt(id, 10);
            } else {
               parsedData.id = id;
            }
            await (dexieDb as any)[colName].put(parsedData);
          } else if (change.type === 'removed') {
            const delId = ['friendRequests', 'friends', 'serverMembers'].includes(colName) ? parseInt(id, 10) : id;
            await (dexieDb as any)[colName].delete(delId);
          }
        } catch (e) {
          console.error('Error syncing from firestore to dexie', e);
        }
      });
    });
    unsubscribes.push(unsub);
  });

  return () => {
    unsubscribes.forEach(unsub => unsub());
  };
}

export async function writeToFirestore(colName: string, id: string | number, data: any) {
  try {
    const docRef = doc(firestoreDb, colName, String(id));
    await setDoc(docRef, data);
  } catch (e) {
    console.error('Error writing to firestore', e);
  }
}

export async function deleteFromFirestore(colName: string, id: string | number) {
  try {
    const docRef = doc(firestoreDb, colName, String(id));
    await deleteDoc(docRef);
  } catch (e) {
    console.error('Error deleting from firestore', e);
  }
}
