import { useCallback, useEffect, useMemo, useState } from 'react';
import { integrationService } from '../../../services/integrationService';
import { DRADS } from '../../../constants/app';

const EMPTY = { enabled: false, byItem: {} };

/**
 * Trạng thái D-RADS cho các dòng CĐHA đang hiện trên Worklist (tự làm mới định kỳ).
 * enabled = kết nối đang bật cho chi nhánh; byItem[orderItemId] = { externalStatus, result, ... }.
 */
export default function useDradsStates(items, branchId) {
  const [state, setState] = useState(EMPTY);

  const ids = useMemo(
    () =>
      (items || [])
        .filter((i) => i.service?.category === DRADS.SERVICE_CATEGORY)
        .map((i) => i.id)
        .sort()
        .join(','),
    [items],
  );

  const load = useCallback(async () => {
    try {
      const res = await integrationService.getDradsItemStates(ids ? ids.split(',') : [], branchId);
      setState({
        enabled: !!res?.enabled,
        byItem: Object.fromEntries((res?.items || []).map((s) => [s.orderItemId, s])),
      });
    } catch {
      // Không có quyền / mất kết nối: ẩn tính năng, Worklist vẫn dùng bình thường
      setState(EMPTY);
    }
  }, [ids, branchId]);

  useEffect(() => {
    if (!branchId) return undefined;
    // Tải sau render đầu, rồi làm mới định kỳ để thấy kết quả D-RADS gửi về
    const first = setTimeout(load, 0);
    const timer = setInterval(load, DRADS.POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load, branchId]);

  return { ...state, reload: load };
}
