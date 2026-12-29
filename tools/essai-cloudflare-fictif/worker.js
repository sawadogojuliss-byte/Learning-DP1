// Essai local uniquement, données fictives et émulateur local fixe.
// Ce fichier n'est pas une API et ne doit jamais être déployé.
import { initializeApp, getApps } from 'firebase-admin/app';
import { initializeFirestore, getFirestore } from 'firebase-admin/firestore';

export default {
  async fetch() {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8990';
    try {
      let app = getApps().find(x => x.name === 'fictif');
      let db;
      if (app) db = getFirestore(app);
      else {
        app = initializeApp({ projectId: 'demo-worker-fictif' }, 'fictif');
        db = initializeFirestore(app, { preferRest: true });
      }
      const ref = db.collection('tests').doc('fictif');
      await db.runTransaction(async tx => {
        const doc = await tx.get(ref);
        if (!doc.exists) tx.create(ref, { fictif: true });
      });
      return new Response('TRANSACTION_FICTIVE_OK');
    } catch (e) {
      console.error('Essai fictif en échec :', e instanceof Error ? e.message : 'erreur');
      return new Response('TRANSACTION_FICTIVE_ECHOUEE', { status: 500 });
    }
  }
};
