import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import '../lib/leafletIcons';

const DEFAULT_CENTER = [31.634, 74.8723]; // fallback: Amritsar, in case geolocation is denied

function ClickToMove({ onMove }) {
  useMapEvents({
    click(e) {
      onMove([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

export default function LocationPicker({ value, onChange }) {
  const [center] = useState(value || DEFAULT_CENTER);
  const [hasRequestedGeo, setHasRequestedGeo] = useState(false);

  useEffect(() => {
    if (value || hasRequestedGeo) return;
    setHasRequestedGeo(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => onChange([pos.coords.latitude, pos.coords.longitude]),
        () => onChange(DEFAULT_CENTER), // permission denied / unavailable — fall back silently
        { timeout: 5000 }
      );
    } else {
      onChange(DEFAULT_CENTER);
    }
  }, [value, hasRequestedGeo, onChange]);

  const position = value || center;

  return (
    <div className="overflow-hidden rounded-sm border border-line">
      <MapContainer center={position} zoom={15} style={{ height: '280px', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker
          position={position}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const { lat, lng } = e.target.getLatLng();
              onChange([lat, lng]);
            },
          }}
        />
        <ClickToMove onMove={onChange} />
      </MapContainer>
      <p className="bg-paper-raised px-3 py-2 text-xs text-slate">
        Drag the pin or tap the map to set the exact location.
      </p>
    </div>
  );
}
