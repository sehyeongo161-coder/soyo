import { useEffect, useRef, useState } from "react";
import { loadPhoto, waitForPhoto } from "./photoStore";

// 다른 기기가 올리는 중이면 파일 도착 알림을 받고, 연결 오류 때만 다시 시도한다.
export function usePhotoUrl(id, kind, canDownload) {
  const [loaded, setLoaded] = useState({ id: "", kind: "", canDownload: false, url: "", missing: false });
  const canDownloadRef = useRef(canDownload);
  const prevCanDownloadRef = useRef(canDownload);
  const triggerRef = useRef(null);

  useEffect(() => {
    canDownloadRef.current = canDownload;
    if (prevCanDownloadRef.current === canDownload) return;
    prevCanDownloadRef.current = canDownload;
    triggerRef.current?.(canDownload);
  }, [canDownload]);

  useEffect(() => {
    let alive = true, url = "", timer, unsubscribe, wait = 2000, loading = false;
    const stopWait = () => {
      const fn = unsubscribe;
      unsubscribe = null;
      fn?.();
      clearTimeout(timer);
      timer = undefined;
    };
    const show = blob => {
      if (!alive || url) return;
      url = URL.createObjectURL(blob);
      stopWait();
      setLoaded({ id, kind, canDownload: canDownloadRef.current, url, missing: false });
    };
    const retry = () => {
      if (!alive || url) return;
      stopWait();
      if (!canDownloadRef.current) return;
      timer = setTimeout(load, wait);
      wait = Math.min(wait * 2, 300000);
    };
    const load = async () => {
      if (!alive || url || loading) return;
      loading = true;
      const allowDownload = canDownloadRef.current;
      try {
        const blob = await loadPhoto(id, kind, allowDownload);
        loading = false;
        if (!alive || url) return;
        if (blob) return show(blob);
        if (!allowDownload && canDownloadRef.current) {
          load();
          return;
        }
        setLoaded({ id, kind, canDownload: canDownloadRef.current, url: "", missing: true });
        if (canDownloadRef.current) {
          let syncDone = false;
          const onReady = nextBlob => { syncDone = true; show(nextBlob); };
          const onError = () => { syncDone = true; retry(); };
          const unsub = waitForPhoto(id, kind, onReady, onError);
          if (!alive || url || syncDone || !canDownloadRef.current) {
            unsub?.();
          } else {
            unsubscribe = unsub;
            // 오래된 누락 파일마다 구독을 계속 유지하지 않는다.
            timer = setTimeout(retry, 60000);
          }
        }
      } catch {
        loading = false;
        if (!alive || url) return;
        if (!allowDownload && canDownloadRef.current) {
          load();
          return;
        }
        setLoaded({ id, kind, canDownload: canDownloadRef.current, url: "", missing: true });
        retry();
      }
    };
    triggerRef.current = nextCanDownload => {
      if (!alive || url) return;
      if (nextCanDownload) {
        stopWait();
        wait = 2000;
        load();
      } else {
        stopWait();
        if (!loading) setLoaded({ id, kind, canDownload: false, url: "", missing: true });
      }
    };
    load();
    return () => {
      alive = false;
      triggerRef.current = null;
      stopWait();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, kind]);

  const valid = loaded.id === id && loaded.kind === kind && (!!loaded.url || loaded.canDownload === canDownload);
  return valid ? { id: loaded.id, url: loaded.url, missing: loaded.missing } : { id, url: "", missing: false };
}
