import { useCallback } from 'react';
import { loadPersist, savePersist } from '../lib/storage';

/* ---------- 本地持久化 Hook ----------
 * 包装 common_localstorage.js 的 loadPersist / savePersist，
 * 给页面提供一个按命名空间（d1/d2/d3）读写 localStorage 的稳定接口。 */

/**
 * @param {string} namespace 命名空间，如 'd1'
 * @returns {{load: Function, save: Function}}
 */
export function usePersist(namespace) {
  const load = useCallback(() => loadPersist(namespace), [namespace]);
  const save = useCallback((patch) => savePersist(namespace, patch), [namespace]);
  return { load, save };
}