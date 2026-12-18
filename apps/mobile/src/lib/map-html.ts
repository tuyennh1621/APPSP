export type MapMarker = { id: string; lat: number; lng: number; title: string; subtitle?: string };

export type MapProps = {
  markers: MapMarker[];
  /** Vị trí người dùng (chấm xanh) */
  user?: { lat: number; lng: number } | null;
  height?: number;
  /** Mức zoom khi chỉ có một điểm */
  zoom?: number;
  onSelect?: (id: string) => void;
};

export const MAP_MESSAGE_PREFIX = 'bsmap:';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Trang HTML bản đồ OpenStreetMap (Leaflet). Bấm vào tên sân trong popup sẽ gửi
 * "bsmap:<id>" ra ngoài (WebView trên điện thoại, iframe trên web).
 */
export function buildMapHtml({ markers, user, zoom = 15 }: MapProps): string {
  const data = JSON.stringify({
    markers: markers.map((m) => ({ ...m, title: esc(m.title), subtitle: m.subtitle ? esc(m.subtitle) : '' })),
    user: user ?? null,
    zoom,
  });
  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body,#map{height:100%;margin:0;font-family:system-ui,-apple-system,sans-serif}
  .pin{background:#16A34A;color:#fff;border:2px solid #fff;border-radius:999px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,.35)}
  .me{background:#2563EB;border:3px solid #fff;border-radius:999px;width:14px;height:14px;box-shadow:0 0 0 6px rgba(37,99,235,.25)}
  .pop b{display:block;font-size:14px;margin-bottom:2px}
  .pop a{display:inline-block;margin-top:6px;color:#16A34A;font-weight:700;text-decoration:none}
</style></head><body><div id="map"></div><script>
var D=${data};
function send(id){var m='${MAP_MESSAGE_PREFIX}'+id;
  if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(m)}else{window.parent.postMessage(m,'*')}}
var map=L.map('map',{zoomControl:true,attributionControl:true});
L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',{maxZoom:19,subdomains:'abcd',attribution:'&copy; OpenStreetMap &copy; CARTO'}).addTo(map);
var pts=[];
D.markers.forEach(function(m,i){
  var icon=L.divIcon({className:'',html:'<div class="pin">'+(i+1)+'</div>',iconSize:[28,28],iconAnchor:[14,14]});
  var html='<div class="pop"><b>'+m.title+'</b>'+(m.subtitle?'<span>'+m.subtitle+'</span><br>':'')+'<a href="#" onclick="send(\\''+m.id+'\\');return false">Xem sân ›</a></div>';
  L.marker([m.lat,m.lng],{icon:icon}).addTo(map).bindPopup(html);
  pts.push([m.lat,m.lng]);
});
if(D.user){L.marker([D.user.lat,D.user.lng],{icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[14,14],iconAnchor:[7,7]})}).addTo(map);pts.push([D.user.lat,D.user.lng]);}
if(pts.length>1){map.fitBounds(pts,{padding:[30,30],maxZoom:15})}
else if(pts.length===1){map.setView(pts[0],D.zoom)}
else{map.setView([16.0,106.0],5)}
</script></body></html>`;
}
