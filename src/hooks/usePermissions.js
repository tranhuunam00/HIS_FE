import { useEffect, useState } from 'react';
import { authAdminService } from '../services/authAdminService';
import { STORAGE_KEYS, SUPER_USER } from '../constants/app';

// Dùng chung 1 request /auth/me cho mọi trang trong cùng phiên.
let currentUserPromise = null;

export const loadCurrentUser = (force = false) => {
  if (force || !currentUserPromise) {
    currentUserPromise = authAdminService.getCurrentUser().catch((err) => {
      currentUserPromise = null;
      throw err;
    });
  }
  return currentUserPromise;
};

export const clearCurrentUserCache = () => {
  currentUserPromise = null;
};

export const getActiveBranchId = () => localStorage.getItem(STORAGE_KEYS.ACTIVE_BRANCH_ID);

/** Tài khoản toàn quyền: mọi nơi trên giao diện dùng chung hàm này. */
export const isSuperUser = (user) =>
  !!user &&
  (SUPER_USER.ROLES.includes(user.roleName) ||
    user.username === SUPER_USER.USERNAME ||
    user.email === SUPER_USER.EMAIL);

export const checkBranchPermission = (user, permissionField, branchId = getActiveBranchId()) => {
  if (!user) return false;
  if (isSuperUser(user)) return true;
  if (!branchId) return false;
  const branchPerm = user.scopedPermissions?.find((p) => p.branchId === branchId);
  return branchPerm ? !!branchPerm[permissionField] : false;
};

/** Hook quyền theo chi nhánh đang chọn. */
export default function usePermissions() {
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    let alive = true;
    let retryTimer;
    // Mạng chập chờn / backend đang khởi động lại: thử lại vài lần thay vì ẩn hết nút thao tác
    const load = (attempt = 0) => {
      loadCurrentUser()
        .then((u) => alive && setCurrentUser(u))
        .catch((err) => {
          console.error(err);
          if (alive && attempt < 5) retryTimer = setTimeout(() => load(attempt + 1), 2000 * (attempt + 1));
        });
    };
    load();
    return () => {
      alive = false;
      clearTimeout(retryTimer);
    };
  }, []);

  return {
    currentUser,
    can: (permissionField) => checkBranchPermission(currentUser, permissionField),
  };
}
