# Security Specification — CajaPro Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All paths not explicitly matched are denied read and write access.
2. **Verified Identity**: Write operations and private reads require an authenticated user with `request.auth.token.email_verified == true`.
3. **No Self-Assigned Admin**: Regular users registering `/users/{uid}` can only set `role == "user"` and `active == true`. Only the verified bootstrapped admin email (`ivon.cisternas.m@gmail.com`) may initialize with `role == "admin"`, and only an existing admin (`isAdmin()`) can create/delete `/admins/{uid}` or modify roles.
4. **PII Isolation**: User emails live in `/users/{uid}` and can only be read (`get`) by the owner or an admin; `list` on `/users` is restricted exclusively to `isAdmin()`.
5. **Ownership & RBAC on Projects**: Projects belong to `ownerId`. Owners can read/create/update their own active projects; admins can read/update/delete all projects.
6. **Parent-Child Master Gate & Atomicity on Payments**: Payments live under `/projects/{projectId}/payments/{paymentId}`. Every create/delete checks the parent project's ownership/admin role via `get()`, and validates `getAfter()` on the parent project so `paymentCount` and `totalPaid` update atomically in the same batch.
7. **Strict Timestamps & Immutable Fields**: `createdAt` must equal `request.time` on create and never change on update. `updatedAt` must equal `request.time`. `ownerId` and `uid` are immutable.
8. **Terminal State Locking**: Once a project reaches `status == "Pagado"` or `"Completado"`, only an admin (`isAdmin()`) can modify or delete it.

## 2. The "Dirty Dozen" Attack Payloads (Must return PERMISSION_DENIED)
1. **Self-Admin Escalation**: Regular user creates `/users/userA` with `{ "uid": "userA", "role": "admin", "active": true }`.
2. **Email Spoofing**: Unverified token (`email_verified: false`) claims `email: "ivon.cisternas.m@gmail.com"` and reads `/users`.
3. **Shadow Field Injection**: User creates `/projects/p1` with all valid fields plus `"isVerified": true`.
4. **Owner Spoofing**: User A creates `/projects/p2` with `"ownerId": "userB"`.
5. **Cross-User Project Read/List**: User A queries `/projects` without scoping to `ownerId == "userA"` or fetches User B's project.
6. **Cross-User PII Read**: User A reads `/users/userB`.
7. **Client Timestamp Forgery**: User creates `/projects/p3` with `"createdAt": "2020-01-01T00:00:00Z"` instead of server timestamp.
8. **ID Poisoning**: User writes `/projects/` with a 500-character document ID containing spaces or special characters.
9. **Value Poisoning on Update**: User updates `/projects/p1` setting `grossAmount: -5000` or `institution: ""`.
10. **Role Escalation on Update**: Regular user updates `/users/userA` with `{ "role": "admin" }`.
11. **Orphaned / Non-Atomic Payment**: User creates `/projects/p1/payments/pay1` without updating `/projects/p1` `paymentCount` and `totalPaid` in the same batch.
12. **Terminal State Mutation**: Non-admin user updates a project whose existing `status` is `"Pagado"`.

## 3. Red Team Audit Summary
- **Identity Spoofing**: Closed via `incoming().ownerId == request.auth.uid` on create and `incoming().ownerId == existing().ownerId` on update.
- **Shadow Update / Ghost Field**: Closed via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.
- **Value Poisoning**: Closed via `isValidProject()`, `isValidPayment()`, `isValidUserProfile()`, and `isValidAdminMarker()` called on both create and update.
- **Email Spoofing**: Closed via `request.auth.token.email_verified == true` inside `isVerified()` and `isBootstrappedAdmin()`.
- **Query Trust**: Closed via `allow list: if isAdmin() || (isVerified() && resource.data.ownerId == request.auth.uid);` on `/projects`, and `isAdmin()` on `/users` and `/admins`.
- **Resource Poisoning**: Closed via `isValidId()` and explicit `.size()` bounds on every string.
