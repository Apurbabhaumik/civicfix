import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// react-leaflet's default marker icon paths break under Vite's bundling
// (it looks for the images at a URL that doesn't exist in the built
// output) — this re-points Leaflet's default icon at the bundled assets.
// Without this fix, markers silently render as broken image icons.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

export function severityIcon(severity) {
  const colors = { high: '#a63d2f', medium: '#c47a1f', low: '#1f6f63' };
  const color = colors[severity] || colors.medium;
  return L.divIcon({
    className: '',
    html: `<span style="display:block;width:14px;height:14px;border-radius:999px;background:${color};border:2px solid white;box-shadow:0 0 0 1px rgba(0,0,0,0.25);"></span>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

export default L;
