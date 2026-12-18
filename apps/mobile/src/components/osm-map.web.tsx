import { useEffect, useMemo, useRef } from 'react';

import { useTheme } from '@/hooks/use-theme';
import { buildMapHtml, MAP_MESSAGE_PREFIX, type MapProps } from '@/lib/map-html';

/** Bản đồ OpenStreetMap trên web: nhúng iframe, nhận sự kiện chọn sân qua postMessage. */
export function OsmMap(props: MapProps) {
  const theme = useTheme();
  const { markers, user, zoom, onSelect, height = 320 } = props;
  const html = useMemo(() => buildMapHtml({ markers, user, zoom }), [markers, user, zoom]);
  const frame = useRef<HTMLIFrameElement>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow) return;
      if (typeof e.data === 'string' && e.data.startsWith(MAP_MESSAGE_PREFIX)) {
        onSelectRef.current?.(e.data.slice(MAP_MESSAGE_PREFIX.length));
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <iframe
      ref={frame}
      title="Bản đồ sân"
      srcDoc={html}
      sandbox="allow-scripts"
      style={{
        width: '100%',
        height,
        border: `1px solid ${theme.border}`,
        borderRadius: 16,
        display: 'block',
      }}
    />
  );
}
