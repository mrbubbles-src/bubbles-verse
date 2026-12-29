const canDeleteEntry = (role: string) => {
  return role === 'SUPERADMIN';
};

const canManageUsers = (role: string) => {
  return role === 'SUPERADMIN';
};

const canSubmitEntry = (role: string) => {
  return ['SUPERADMIN', 'MODERATOR', 'GUEST'].includes(role);
};

// Unlike draft submissions, uploads create immediately accessible assets.
export function canUploadEntryImage(role: string) {
  return role === 'SUPERADMIN' || role === 'MODERATOR';
}

const canViewEntries = (role: string) => {
  return ['SUPERADMIN', 'MODERATOR', 'GUEST'].includes(role);
};

export { canDeleteEntry, canManageUsers, canSubmitEntry, canViewEntries };
