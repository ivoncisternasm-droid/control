import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  Payment,
  PaymentFormValues,
  Project,
  ProjectFormValues,
  UserInvitation,
  UserProfile,
  UserRole,
} from '../types/finance';
import { BOOTSTRAPPED_ADMIN_EMAIL, SCHEMA_LIMITS } from '../types/finance';
import {
  buildSampleDemoData,
  calculateChileanTotals,
  generateSafeId,
  resolveAutoStatus,
} from '../utils/chileanFinance';

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function assertValidId(id: string): void {
  if (!id || id.length > SCHEMA_LIMITS.ID_MAX || !SCHEMA_LIMITS.ID_PATTERN.test(id)) {
    throw new Error('Identificador de documento inválido.');
  }
}

export async function ensureUserProfile(firebaseUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}): Promise<UserProfile> {
  assertValidId(firebaseUser.uid);
  const userPath = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  const exactEmail = firebaseUser.email || '';
  const email = exactEmail.slice(0, SCHEMA_LIMITS.EMAIL_MAX);
  const displayName = clampString(
    firebaseUser.displayName || email.split('@')[0] || 'Usuario PYME',
    SCHEMA_LIMITS.DISPLAY_NAME_MAX
  );
  const photoURL = (firebaseUser.photoURL || '').slice(0, SCHEMA_LIMITS.PHOTO_URL_MAX);
  const isBootstrap =
    firebaseUser.emailVerified &&
    email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        uid: String(data.uid || firebaseUser.uid),
        email: String(data.email || email),
        displayName: String(data.displayName || displayName),
        photoURL: String(data.photoURL || photoURL),
        role: data.role === 'admin' || isBootstrap ? 'admin' : 'user',
        active: data.active !== false,
      };
    }

    let resolvedDisplayName = displayName;
    if (email) {
      try {
        const invSnap = await getDocs(
          query(
            collection(db, 'invitations'),
            where('email', '==', email.toLowerCase()),
            limit(1)
          )
        );
        if (!invSnap.empty) {
          const invData = invSnap.docs[0].data() as Record<string, unknown>;
          const invName = String(invData.displayName || '').trim();
          if (invName && !firebaseUser.displayName) {
            resolvedDisplayName = clampString(invName, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
          }
        }
      } catch {
        // Ignorar si no existe invitación o no aplica
      }
    }

    const initialRole: UserRole = isBootstrap ? 'admin' : 'user';
    const profilePayload = {
      uid: firebaseUser.uid,
      email,
      displayName: resolvedDisplayName,
      photoURL,
      role: initialRole,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, profilePayload);

    if (isBootstrap) {
      const adminRef = doc(db, 'admins', firebaseUser.uid);
      batch.set(adminRef, {
        uid: firebaseUser.uid,
        grantedAt: serverTimestamp(),
        grantedBy: firebaseUser.uid,
      });
    }

    await batch.commit();

    return {
      uid: firebaseUser.uid,
      email,
      displayName: resolvedDisplayName,
      photoURL,
      role: initialRole,
      active: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function createProjectInFirestore(
  ownerId: string,
  values: ProjectFormValues
): Promise<string> {
  assertValidId(ownerId);
  const projectId = generateSafeId('prj');
  const institution = clampString(values.institution, SCHEMA_LIMITS.INSTITUTION_MAX);
  const name = clampString(values.name, SCHEMA_LIMITS.PROJECT_NAME_MAX);
  const calc = calculateChileanTotals(values.grossAmount, values.investment);

  if (institution.length < SCHEMA_LIMITS.INSTITUTION_MIN) {
    throw new Error('Ingresa el nombre de la institución o cliente (mínimo 2 caracteres).');
  }
  if (calc.grossAmount <= 0) {
    throw new Error('El valor bruto del proyecto debe ser mayor a $0.');
  }

  const projectPath = `projects/${projectId}`;
  try {
    await setDoc(doc(db, 'projects', projectId), {
      ownerId,
      institution,
      name,
      startDate: values.startDate,
      grossAmount: calc.grossAmount,
      netAmount: calc.netAmount,
      ivaAmount: calc.ivaAmount,
      investment: calc.investment,
      profit: calc.profit,
      totalPaid: 0,
      balance: calc.grossAmount,
      paymentCount: 0,
      status: values.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, projectPath);
  }
}

export async function updateProjectInFirestore(
  project: Project,
  values: ProjectFormValues
): Promise<void> {
  assertValidId(project.id);
  const institution = clampString(values.institution, SCHEMA_LIMITS.INSTITUTION_MAX);
  const name = clampString(values.name, SCHEMA_LIMITS.PROJECT_NAME_MAX);
  const calc = calculateChileanTotals(values.grossAmount, values.investment);
  const balance = calc.grossAmount - project.totalPaid;

  const projectPath = `projects/${project.id}`;
  try {
    await updateDoc(doc(db, 'projects', project.id), {
      institution,
      name,
      startDate: values.startDate,
      grossAmount: calc.grossAmount,
      netAmount: calc.netAmount,
      ivaAmount: calc.ivaAmount,
      investment: calc.investment,
      profit: calc.profit,
      balance,
      status: values.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, projectPath);
  }
}

export async function deleteProjectInFirestore(projectId: string): Promise<void> {
  assertValidId(projectId);
  const projectPath = `projects/${projectId}`;
  try {
    // Eliminar subcolección de abonos primero (acotado por límite)
    const paySnap = await getDocs(
      collection(db, 'projects', projectId, 'payments')
    );
    const batch = writeBatch(db);
    paySnap.docs.forEach((payDoc) => {
      batch.delete(payDoc.ref);
    });
    batch.delete(doc(db, 'projects', projectId));
    await batch.commit();
  } catch (error) {
    // Fallback si subcolección no tiene docs o requiere borrado simple
    try {
      await deleteDoc(doc(db, 'projects', projectId));
    } catch (innerError) {
      handleFirestoreError(innerError || error, OperationType.DELETE, projectPath);
    }
  }
}

export async function addPaymentAtomic(
  project: Project,
  ownerId: string,
  values: PaymentFormValues
): Promise<string> {
  assertValidId(project.id);
  assertValidId(ownerId);
  const amount = Math.round(values.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('El monto del abono debe ser mayor a $0.');
  }

  const paymentId = generateSafeId('pay');
  const note = clampString(values.note, SCHEMA_LIMITS.NOTE_MAX);
  const newTotalPaid = project.totalPaid + amount;
  const newBalance = project.grossAmount - newTotalPaid;
  const newStatus = resolveAutoStatus(project.status, project.grossAmount, newTotalPaid);

  const paymentRef = doc(db, 'projects', project.id, 'payments', paymentId);
  const projectRef = doc(db, 'projects', project.id);

  try {
    const batch = writeBatch(db);
    batch.set(paymentRef, {
      projectId: project.id,
      ownerId,
      amount,
      date: values.date,
      method: values.method,
      note,
      createdAt: serverTimestamp(),
    });
    batch.update(projectRef, {
      totalPaid: newTotalPaid,
      balance: newBalance,
      paymentCount: project.paymentCount + 1,
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return paymentId;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `projects/${project.id}/payments/${paymentId}`
    );
  }
}

export async function deletePaymentAtomic(
  project: Project,
  payment: Payment
): Promise<void> {
  assertValidId(project.id);
  assertValidId(payment.id);
  const newTotalPaid = Math.max(0, project.totalPaid - payment.amount);
  const newBalance = project.grossAmount - newTotalPaid;
  const newCount = Math.max(0, project.paymentCount - 1);
  const newStatus = resolveAutoStatus(project.status, project.grossAmount, newTotalPaid);

  const paymentRef = doc(db, 'projects', project.id, 'payments', payment.id);
  const projectRef = doc(db, 'projects', project.id);

  try {
    const batch = writeBatch(db);
    batch.delete(paymentRef);
    batch.update(projectRef, {
      totalPaid: newTotalPaid,
      balance: newBalance,
      paymentCount: newCount,
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `projects/${project.id}/payments/${payment.id}`
    );
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const qSnap = await getDocs(collection(db, 'users'));
    return qSnap.docs
      .slice(0, 100)
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          uid: String(data.uid || d.id),
          email: String(data.email || ''),
          displayName: String(data.displayName || 'Usuario'),
          photoURL: String(data.photoURL || ''),
          role: data.role === 'admin' ? 'admin' : 'user',
          active: data.active !== false,
        };
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleAtomic(
  targetUser: UserProfile,
  newRole: UserRole,
  actingAdminUid: string
): Promise<void> {
  assertValidId(targetUser.uid);
  assertValidId(actingAdminUid);
  const userRef = doc(db, 'users', targetUser.uid);
  const adminMarkerRef = doc(db, 'admins', targetUser.uid);

  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    if (newRole === 'admin') {
      batch.set(adminMarkerRef, {
        uid: targetUser.uid,
        grantedAt: serverTimestamp(),
        grantedBy: actingAdminUid,
      });
    } else {
      batch.delete(adminMarkerRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function toggleUserActiveInFirestore(
  targetUser: UserProfile,
  active: boolean
): Promise<void> {
  assertValidId(targetUser.uid);
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function fetchInvitationsForAdmin(): Promise<UserInvitation[]> {
  try {
    const qSnap = await getDocs(query(collection(db, 'invitations'), limit(100)));
    return qSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        email: String(data.email || ''),
        displayName: String(data.displayName || ''),
        role: data.role === 'admin' ? 'admin' : 'user',
        invitedBy: String(data.invitedBy || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'invitations');
  }
}

export async function createInvitationInFirestore(
  actingAdminUid: string,
  displayName: string,
  email: string,
  role: UserRole
): Promise<UserInvitation> {
  assertValidId(actingAdminUid);
  const cleanEmail = email.trim().toLowerCase().slice(0, SCHEMA_LIMITS.EMAIL_MAX);
  const cleanName = clampString(displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
  if (cleanName.length < SCHEMA_LIMITS.DISPLAY_NAME_MIN) {
    throw new Error('Ingresa el nombre completo del usuario.');
  }
  if (cleanEmail.length < SCHEMA_LIMITS.EMAIL_MIN || !cleanEmail.includes('@')) {
    throw new Error('Ingresa un correo electrónico válido.');
  }

  const inviteId = generateSafeId('inv');
  const path = `invitations/${inviteId}`;
  try {
    await setDoc(doc(db, 'invitations', inviteId), {
      id: inviteId,
      email: cleanEmail,
      displayName: cleanName,
      role,
      invitedBy: actingAdminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: inviteId,
      email: cleanEmail,
      displayName: cleanName,
      role,
      invitedBy: actingAdminUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInvitationRoleInFirestore(
  inviteId: string,
  displayName: string,
  role: UserRole
): Promise<void> {
  assertValidId(inviteId);
  try {
    await updateDoc(doc(db, 'invitations', inviteId), {
      displayName: clampString(displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invitations/${inviteId}`);
  }
}

export async function deleteInvitationInFirestore(inviteId: string): Promise<void> {
  assertValidId(inviteId);
  try {
    await deleteDoc(doc(db, 'invitations', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `invitations/${inviteId}`);
  }
}

export async function seedSampleProjectsIntoFirestore(ownerId: string): Promise<number> {
  assertValidId(ownerId);
  const { projects, payments } = buildSampleDemoData(ownerId);
  try {
    // Usar solo proyectos iniciales en un batch limpio (<= 5 proyectos)
    const batch = writeBatch(db);
    for (const proj of projects) {
      const pid = generateSafeId('prj');
      const projPayments = payments.filter((p) => p.projectId === proj.id);
      const totalPaid = projPayments.reduce((acc, p) => acc + p.amount, 0);
      const balance = proj.grossAmount - totalPaid;

      batch.set(doc(db, 'projects', pid), {
        ownerId,
        institution: proj.institution,
        name: proj.name,
        startDate: proj.startDate,
        grossAmount: proj.grossAmount,
        netAmount: proj.netAmount,
        ivaAmount: proj.ivaAmount,
        investment: proj.investment,
        profit: proj.profit,
        totalPaid: 0,
        balance: proj.grossAmount,
        paymentCount: 0,
        status: proj.status === 'Pagado' || proj.status === 'Completado' ? 'Pendiente' : proj.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void totalPaid;
      void balance;
    }
    await batch.commit();
    return projects.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'projects');
  }
}

export async function loadProjectPaymentsOnce(projectId: string): Promise<Payment[]> {
  assertValidId(projectId);
  const path = `projects/${projectId}/payments`;
  try {
    const snap = await getDocs(collection(db, 'projects', projectId, 'payments'));
    return snap.docs.slice(0, 100).map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        projectId: String(data.projectId || projectId),
        ownerId: String(data.ownerId || ''),
        amount: Number(data.amount || 0),
        date: String(data.date || ''),
        method: (data.method as Payment['method']) || 'Transferencia',
        note: String(data.note || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Re-export limit reference helper check for future pagination
export { limit };
